import { Router } from 'express';
import jwt from 'jsonwebtoken';
import { prisma } from '../context';
import { activateTransactionPurchase, buildPaymentReference, getPlanById, TELLY_PLANS } from '../lib/payments';

export const paymentsRouter = Router();

const shouldAutoConfirmPayments = process.env.PAYMENTS_AUTO_CONFIRM === 'true';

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

const startCheckout = async (req: any, res: any) => {
    try {
        const { planId, targetPhoneNumber } = req.body;
        const plan = getPlanById(planId);

        if (!plan) {
            return res.status(400).json({ error: 'Unknown payment plan selected' });
        }

        if (!targetPhoneNumber) {
            return res.status(400).json({ error: 'Phone number is required for M-Pesa checkout' });
        }

        const transaction = await prisma.transaction.create({
            data: {
                userId: req.user.userId,
                amount: plan.amount,
                currency: plan.currency,
                planName: plan.name,
                status: 'PENDING',
                gateway: 'mpesa',
                reference: buildPaymentReference('STK')
            }
        });

        res.json({
            status: 'PROCESSING',
            message: shouldAutoConfirmPayments
                ? 'Checkout started. We are waiting for M-Pesa confirmation.'
                : 'Checkout started and is pending provider confirmation.',
            transactionId: transaction.id,
            checkoutRequestId: `ws_CO_${Date.now()}`,
            plan
        });

        if (shouldAutoConfirmPayments) {
            setTimeout(async () => {
                try {
                    await activateTransactionPurchase(prisma, transaction.id);
                    console.log(`[Payments] Activated ${plan.name} for user ${req.user.userId}`);
                } catch (activationError) {
                    console.error('[Payments] Activation failed:', activationError);
                    await prisma.transaction.update({
                        where: { id: transaction.id },
                        data: { status: 'FAILED' }
                    }).catch(() => {});
                }
            }, 1500);
        }
    } catch (error) {
        console.error('Checkout error:', error);
        res.status(500).json({ error: 'Failed to start checkout' });
    }
};

paymentsRouter.get('/plans', authenticate, async (_req, res) => {
    res.json({
        plans: TELLY_PLANS
    });
});

paymentsRouter.get('/history', authenticate, async (req: any, res: any) => {
    try {
        const transactions = await prisma.transaction.findMany({
            where: { userId: req.user.userId },
            take: 12,
            orderBy: { createdAt: 'desc' }
        });

        res.json({
            transactions: transactions.map((transaction) => ({
                id: transaction.id,
                amount: transaction.amount,
                currency: transaction.currency,
                planName: transaction.planName,
                status: transaction.status,
                gateway: transaction.gateway,
                reference: transaction.reference,
                createdAt: transaction.createdAt
            }))
        });
    } catch (error) {
        console.error('Payment history error:', error);
        res.status(500).json({ error: 'Failed to fetch payment history' });
    }
});

paymentsRouter.post('/checkout', authenticate, startCheckout);

paymentsRouter.get('/transactions/:transactionId', authenticate, async (req: any, res: any) => {
    try {
        const transaction = await prisma.transaction.findFirst({
            where: {
                id: req.params.transactionId,
                userId: req.user.userId
            }
        });

        if (!transaction) {
            return res.status(404).json({ error: 'Transaction not found' });
        }

        res.json({
            transaction: {
                id: transaction.id,
                amount: transaction.amount,
                currency: transaction.currency,
                planName: transaction.planName,
                status: transaction.status,
                gateway: transaction.gateway,
                reference: transaction.reference,
                createdAt: transaction.createdAt
            }
        });
    } catch (error) {
        console.error('Transaction lookup error:', error);
        res.status(500).json({ error: 'Failed to fetch transaction status' });
    }
});

paymentsRouter.post('/stk-push', authenticate, async (req: any, res: any) => {
    req.body.planId = req.body.planId || req.body.packageId;
    return startCheckout(req, res);
});
