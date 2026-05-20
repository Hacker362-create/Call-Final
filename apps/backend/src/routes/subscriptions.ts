import { Router } from 'express';
import jwt from 'jsonwebtoken';
import { prisma } from '../context';
import { TELLY_PLANS } from '../lib/payments';

export const subscriptionsRouter = Router();

const authenticate = (req: any, res: any, next: any) => {
    const token = req.headers.authorization?.split(' ')[1];
    if (!token) return res.status(401).json({ error: 'No token provided' });

    try {
        const payload = jwt.verify(token, process.env.JWT_SECRET || 'secret') as any;
        req.user = payload;
        next();
    } catch {
        return res.status(401).json({ error: 'Invalid token' });
    }
};

subscriptionsRouter.get('/catalog', authenticate, async (_req, res) => {
    const subscriptionPlans = TELLY_PLANS.filter((plan) => plan.durationDays > 0);
    const minuteBundles = TELLY_PLANS.filter((plan) => plan.minutesGranted > 0);

    res.json({
        subscriptionPlans,
        minuteBundles
    });
});

subscriptionsRouter.get('/me', authenticate, async (req: any, res: any) => {
    try {
        const user = await prisma.user.findUnique({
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
        const activeSubscription = user.subscriptions.find(
            (subscription) => subscription.status === 'ACTIVE' && subscription.expiresAt > now
        ) || null;
        const effectivePremium = user.isAdmin || Boolean(activeSubscription);

        if (user.isPremium !== effectivePremium) {
            await prisma.user.update({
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
    } catch (error) {
        console.error('Subscription access error:', error);
        res.status(500).json({ error: 'Failed to fetch subscription access' });
    }
});
