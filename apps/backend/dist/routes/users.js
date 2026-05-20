"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.usersRouter = void 0;
const express_1 = require("express");
const jsonwebtoken_1 = __importDefault(require("jsonwebtoken"));
const context_1 = require("../context");
exports.usersRouter = (0, express_1.Router)();
// Simple JWT validation middleware
const authenticate = (req, res, next) => {
    const token = req.headers.authorization?.split(' ')[1];
    if (!token)
        return res.status(401).json({ error: 'No token provided' });
    try {
        const payload = jsonwebtoken_1.default.verify(token, process.env.JWT_SECRET || 'secret');
        req.user = payload;
        next();
    }
    catch (err) {
        res.status(401).json({ error: 'Invalid token' });
    }
};
exports.usersRouter.get('/search', authenticate, async (req, res) => {
    try {
        const query = req.query.query;
        if (!query) {
            return res.json({ users: [] });
        }
        const users = await context_1.prisma.user.findMany({
            where: {
                status: 'ACTIVE',
                OR: [
                    { tellyId: { contains: query, mode: 'insensitive' } },
                    { username: { contains: query, mode: 'insensitive' } },
                    { email: { contains: query, mode: 'insensitive' } }
                ]
            },
            select: { id: true, username: true, tellyId: true, email: true, isVerified: true, isPremium: true },
            take: 8
        });
        res.json({ users });
    }
    catch (err) {
        res.status(500).json({ error: 'Failed to search users' });
    }
});
exports.usersRouter.get('/me', authenticate, async (req, res) => {
    try {
        const userId = req.user.userId;
        const user = await context_1.prisma.user.findUnique({
            where: { id: userId },
            include: {
                subscriptions: {
                    where: {
                        status: 'ACTIVE',
                        expiresAt: { gt: new Date() }
                    },
                    orderBy: { expiresAt: 'asc' },
                    take: 1
                },
                _count: {
                    select: {
                        contacts: true,
                        callsMade: true,
                        callsReceived: true
                    }
                }
            }
        });
        if (!user || user.status === 'DELETED') {
            return res.status(404).json({ error: 'User not found' });
        }
        const activeSubscription = user.subscriptions[0] || null;
        const effectivePremium = user.isAdmin || Boolean(activeSubscription);
        if (user.isPremium !== effectivePremium) {
            await context_1.prisma.user.update({
                where: { id: user.id },
                data: { isPremium: effectivePremium }
            });
        }
        res.json({
            user: {
                id: user.id,
                username: user.username,
                tellyId: user.tellyId,
                email: user.email,
                isAdmin: user.isAdmin,
                isPremium: effectivePremium,
                isVerified: user.isVerified,
                freeMinutesRemaining: user.freeMinutesRemaining,
                status: user.status,
                createdAt: user.createdAt,
                activeSubscription
            },
            counts: {
                contacts: user._count.contacts,
                callsMade: user._count.callsMade,
                callsReceived: user._count.callsReceived
            }
        });
    }
    catch (err) {
        res.status(500).json({ error: 'Failed to fetch profile' });
    }
});
exports.usersRouter.post('/contacts', authenticate, async (req, res) => {
    try {
        const { contactTellyId } = req.body;
        const userId = req.user.userId;
        const contactUser = await context_1.prisma.user.findUnique({ where: { tellyId: contactTellyId } });
        if (!contactUser)
            return res.status(404).json({ error: 'User not found' });
        if (contactUser.id === userId)
            return res.status(400).json({ error: 'Cannot add yourself' });
        const contact = await context_1.prisma.contact.create({
            data: { userId, contactId: contactUser.id },
            include: { contact: { select: { id: true, username: true, tellyId: true } } }
        });
        try {
            await context_1.prisma.contact.create({ data: { userId: contactUser.id, contactId: userId } });
        }
        catch (e) { }
        res.json({ success: true, contact: contact.contact });
    }
    catch (err) {
        res.status(500).json({ error: 'Failed to add contact' });
    }
});
exports.usersRouter.get('/contacts', authenticate, async (req, res) => {
    try {
        const userId = req.user.userId;
        const contacts = await context_1.prisma.contact.findMany({
            where: { userId },
            include: { contact: { select: { id: true, username: true, tellyId: true } } }
        });
        res.json({ contacts: contacts.map(c => c.contact) });
    }
    catch (err) {
        res.status(500).json({ error: 'Failed to fetch contacts' });
    }
});
