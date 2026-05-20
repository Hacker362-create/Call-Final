"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.paymentsRouter = void 0;
const express_1 = require("express");
const jsonwebtoken_1 = __importDefault(require("jsonwebtoken"));
const context_1 = require("../context");
const payments_1 = require("../lib/payments");
exports.paymentsRouter = (0, express_1.Router)();
const shouldAutoConfirmPayments = process.env.PAYMENTS_AUTO_CONFIRM === 'true';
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
const startCheckout = async (req, res) => {
    try {
        const { planId, targetPhoneNumber } = req.body;
        const plan = (0, payments_1.getPlanById)(planId);
        if (!plan) {
            return res.status(400).json({ error: 'Unknown payment plan selected' });
        }
        if (!targetPhoneNumber) {
            return res.status(400).json({ error: 'Phone number is required for M-Pesa checkout' });
        }
        const transaction = await context_1.prisma.transaction.create({
            data: {
                userId: req.user.userId,
                amount: plan.amount,
                currency: plan.currency,
                planName: plan.name,
                status: 'PENDING',
                gateway: 'mpesa',
                reference: (0, payments_1.buildPaymentReference)('STK')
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
                    await (0, payments_1.activateTransactionPurchase)(context_1.prisma, transaction.id);
                    console.log(`[Payments] Activated ${plan.name} for user ${req.user.userId}`);
                }
                catch (activationError) {
                    console.error('[Payments] Activation failed:', activationError);
                    await context_1.prisma.transaction.update({
                        where: { id: transaction.id },
                        data: { status: 'FAILED' }
                    }).catch(() => { });
                }
            }, 1500);
        }
    }
    catch (error) {
        console.error('Checkout error:', error);
        res.status(500).json({ error: 'Failed to start checkout' });
    }
};
exports.paymentsRouter.get('/plans', authenticate, async (_req, res) => {
    res.json({
        plans: payments_1.TELLY_PLANS
    });
});
exports.paymentsRouter.get('/history', authenticate, async (req, res) => {
    try {
        const transactions = await context_1.prisma.transaction.findMany({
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
    }
    catch (error) {
        console.error('Payment history error:', error);
        res.status(500).json({ error: 'Failed to fetch payment history' });
    }
});
exports.paymentsRouter.post('/checkout', authenticate, startCheckout);
exports.paymentsRouter.get('/transactions/:transactionId', authenticate, async (req, res) => {
    try {
        const transaction = await context_1.prisma.transaction.findFirst({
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
    }
    catch (error) {
        console.error('Transaction lookup error:', error);
        res.status(500).json({ error: 'Failed to fetch transaction status' });
    }
});
exports.paymentsRouter.post('/stk-push', authenticate, async (req, res) => {
    req.body.planId = req.body.planId || req.body.packageId;
    return startCheckout(req, res);
});
