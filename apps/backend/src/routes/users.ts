import { Router } from 'express';
import jwt from 'jsonwebtoken';
import { prisma } from '../context';

export const usersRouter = Router();

// Simple JWT validation middleware
const authenticate = (req: any, res: any, next: any) => {
    const token = req.headers.authorization?.split(' ')[1];
    if (!token) return res.status(401).json({ error: 'No token provided' });
    try {
        const payload = jwt.verify(token, process.env.JWT_SECRET || 'secret');
        req.user = payload;
        next();
    } catch (err) {
        res.status(401).json({ error: 'Invalid token' });
    }
};

usersRouter.get('/search', authenticate, async (req, res) => {
    try {
        const query = req.query.query as string;
        if (!query) {
            return res.json({ users: [] });
        }

        const users = await prisma.user.findMany({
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
    } catch (err) {
        res.status(500).json({ error: 'Failed to search users' });
    }
});

usersRouter.get('/me', authenticate, async (req: any, res: any) => {
    try {
        const userId = req.user.userId;
        const user = await prisma.user.findUnique({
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
            await prisma.user.update({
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
    } catch (err) {
        res.status(500).json({ error: 'Failed to fetch profile' });
    }
});

usersRouter.post('/contacts', authenticate, async (req: any, res: any) => {
    try {
        const { contactTellyId } = req.body;
        const userId = req.user.userId;

        const contactUser = await prisma.user.findUnique({ where: { tellyId: contactTellyId } });
        if (!contactUser) return res.status(404).json({ error: 'User not found' });
        if (contactUser.id === userId) return res.status(400).json({ error: 'Cannot add yourself' });

        const contact = await prisma.contact.create({
            data: { userId, contactId: contactUser.id },
            include: { contact: { select: { id: true, username: true, tellyId: true } } }
        });

        try {
            await prisma.contact.create({ data: { userId: contactUser.id, contactId: userId } });
        } catch (e) { }

        res.json({ success: true, contact: contact.contact });
    } catch (err) {
        res.status(500).json({ error: 'Failed to add contact' });
    }
});

usersRouter.get('/contacts', authenticate, async (req: any, res: any) => {
    try {
        const userId = req.user.userId;
        const contacts = await prisma.contact.findMany({
            where: { userId },
            include: { contact: { select: { id: true, username: true, tellyId: true } } }
        });
        res.json({ contacts: contacts.map(c => c.contact) });
    } catch (err) {
        res.status(500).json({ error: 'Failed to fetch contacts' });
    }
});
