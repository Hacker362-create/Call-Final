"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.TELLY_PLANS = void 0;
exports.getPlanById = getPlanById;
exports.getPlanByName = getPlanByName;
exports.buildPaymentReference = buildPaymentReference;
exports.activateTransactionPurchase = activateTransactionPurchase;
exports.TELLY_PLANS = [
    {
        id: 'quick-minutes',
        name: 'Quick Minutes',
        amount: 10,
        currency: 'KES',
        planType: 'minutes',
        minutesGranted: 30,
        durationDays: 0,
        setsPremium: false,
        description: 'Top up 30 call minutes instantly.'
    },
    {
        id: 'daily-minutes-plus',
        name: 'Minutes Plus',
        amount: 30,
        currency: 'KES',
        planType: 'minutes',
        minutesGranted: 120,
        durationDays: 0,
        setsPremium: false,
        description: 'A larger bundle for regular short calls.'
    },
    {
        id: 'daily-unlimited',
        name: 'Daily Unlimited',
        amount: 50,
        currency: 'KES',
        planType: 'daily',
        minutesGranted: 0,
        durationDays: 1,
        setsPremium: true,
        description: 'Unlimited Telly calls for 24 hours.'
    },
    {
        id: 'weekly-unlimited',
        name: 'Weekly Unlimited',
        amount: 180,
        currency: 'KES',
        planType: 'weekly',
        minutesGranted: 0,
        durationDays: 7,
        setsPremium: true,
        description: 'Unlimited calling for one week.'
    },
    {
        id: 'monthly-unlimited',
        name: 'Monthly Unlimited',
        amount: 900,
        currency: 'KES',
        planType: 'monthly',
        minutesGranted: 0,
        durationDays: 30,
        setsPremium: true,
        description: 'Unlimited calling for the full month.'
    }
];
const PLAN_BY_ID = new Map(exports.TELLY_PLANS.map((plan) => [plan.id, plan]));
const PLAN_BY_NAME = new Map(exports.TELLY_PLANS.map((plan) => [plan.name, plan]));
function getPlanById(planId) {
    return PLAN_BY_ID.get(planId) || null;
}
function getPlanByName(planName) {
    return PLAN_BY_NAME.get(planName) || null;
}
function buildPaymentReference(prefix = 'TELLY') {
    return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;
}
async function activateTransactionPurchase(prisma, transactionId) {
    return prisma.$transaction(async (tx) => {
        const transaction = await tx.transaction.findUnique({
            where: { id: transactionId }
        });
        if (!transaction) {
            throw new Error('Transaction not found');
        }
        if (!transaction.userId) {
            throw new Error('Transaction is missing a linked user');
        }
        if (transaction.status === 'COMPLETED') {
            const plan = getPlanByName(transaction.planName);
            return { transaction, plan };
        }
        const plan = getPlanByName(transaction.planName);
        if (!plan) {
            throw new Error(`Unknown plan: ${transaction.planName}`);
        }
        const user = await tx.user.findUnique({
            where: { id: transaction.userId }
        });
        if (!user) {
            throw new Error('User not found for transaction');
        }
        const updates = {};
        if (plan.minutesGranted > 0) {
            updates.freeMinutesRemaining = { increment: plan.minutesGranted };
        }
        if (plan.setsPremium) {
            updates.isPremium = true;
        }
        if (Object.keys(updates).length > 0) {
            await tx.user.update({
                where: { id: user.id },
                data: updates
            });
        }
        if (plan.durationDays > 0) {
            const latestActiveSubscription = await tx.subscription.findFirst({
                where: {
                    userId: user.id,
                    status: 'ACTIVE',
                    expiresAt: { gt: new Date() }
                },
                orderBy: { expiresAt: 'desc' }
            });
            const baseDate = latestActiveSubscription?.expiresAt && latestActiveSubscription.expiresAt > new Date()
                ? latestActiveSubscription.expiresAt
                : new Date();
            const expiresAt = new Date(baseDate.getTime() + plan.durationDays * 24 * 60 * 60 * 1000);
            await tx.subscription.create({
                data: {
                    userId: user.id,
                    planName: plan.name,
                    planType: plan.planType,
                    price: plan.amount,
                    status: 'ACTIVE',
                    expiresAt
                }
            });
        }
        const completedTransaction = await tx.transaction.update({
            where: { id: transaction.id },
            data: {
                status: 'COMPLETED',
                reference: transaction.reference || buildPaymentReference('MPESA')
            }
        });
        return { transaction: completedTransaction, plan };
    });
}
