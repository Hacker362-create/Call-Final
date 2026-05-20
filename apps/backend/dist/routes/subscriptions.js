"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.subscriptionsRouter = void 0;
const express_1 = require("express");
const jsonwebtoken_1 = __importDefault(require("jsonwebtoken"));
const context_1 = require("../context");
const payments_1 = require("../lib/payments");
exports.subscriptionsRouter = (0, express_1.Router)();
const authenticate = (req, res, next) => {
    const token = req.headers.authorization?.split(' ')[1];
    if (!token)
        return res.status(401).json({ error: 'No token provided' });
    try {
        const payload = jsonwebtoken_1.default.verify(token, process.env.JWT_SECRET || 'secret');
        req.user = payload;
        next();
    }
    catch {
        return res.status(401).json({ error: 'Invalid token' });
    }
};
exports.subscriptionsRouter.get('/catalog', authenticate, async (_req, res) => {
    const subscriptionPlans = payments_1.TELLY_PLANS.filter((plan) => plan.durationDays > 0);
    const minuteBundles = payments_1.TELLY_PLANS.filter((plan) => plan.minutesGranted > 0);
    res.json({
        subscriptionPlans,
        minuteBundles
    });
});
exports.subscriptionsRouter.get('/me', authenticate, async (req, res) => {
    try {
        const user = await context_1.prisma.user.findUnique({
            where: { id: req.user.userId },
            include: {
                subscriptions: {
                    orderBy: { createdAt: 'desc' },
                    take: 8
                }
            }
        });
        if (!user || user.status === 'DELETED') {
            return res.status(404).json({ error: 'User not found' });
        }
        const now = new Date();
        const activeSubscription = user.subscriptions.find((subscription) => subscription.status === 'ACTIVE' && subscription.expiresAt > now) || null;
        const effectivePremium = user.isAdmin || Boolean(activeSubscription);
        if (user.isPremium !== effectivePremium) {
            await context_1.prisma.user.update({
                where: { id: user.id },
                data: { isPremium: effectivePremium }
            });
        }
        res.json({
            access: {
                userId: user.id,
                username: user.username,
                tellyId: user.tellyId,
                status: user.status,
                isPremium: effectivePremium,
                freeMinutesRemaining: user.freeMinutesRemaining,
                activeSubscription: activeSubscription
                    ? {
                        id: activeSubscription.id,
                        planName: activeSubscription.planName,
                        planType: activeSubscription.planType,
                        status: activeSubscription.status,
                        price: activeSubscription.price,
                        expiresAt: activeSubscription.expiresAt,
                        createdAt: activeSubscription.createdAt
                    }
                    : null
            },
            recentSubscriptions: user.subscriptions.map((subscription) => ({
                id: subscription.id,
                planName: subscription.planName,
                planType: subscription.planType,
                status: subscription.status,
                price: subscription.price,
                expiresAt: subscription.expiresAt,
                createdAt: subscription.createdAt
            }))
        });
    }
    catch (error) {
        console.error('Subscription access error:', error);
        res.status(500).json({ error: 'Failed to fetch subscription access' });
    }
});
