"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.adminRouter = void 0;
const express_1 = require("express");
const jsonwebtoken_1 = __importDefault(require("jsonwebtoken"));
const context_1 = require("../context");
const payments_1 = require("../lib/payments");
exports.adminRouter = (0, express_1.Router)();
// Middleware to verify JWT and check isAdmin
const authenticateAdmin = (req, res, next) => {
    const token = req.headers.authorization?.split(' ')[1];
    if (!token)
        return res.status(401).json({ error: 'No token provided' });
    try {
        const payload = jsonwebtoken_1.default.verify(token, process.env.JWT_SECRET || 'secret');
        if (!payload.isAdmin) {
            return res.status(403).json({ error: 'Forbidden: Admin access required' });
        }
        req.user = payload;
        next();
    }
    catch (err) {
        res.status(401).json({ error: 'Invalid token' });
    }
};
// GET /api/admin/stats - Real-time statistics
exports.adminRouter.get('/stats', authenticateAdmin, async (req, res) => {
    try {
        const [totalCalls, totalUsers, allLogs, totalSubscriptions] = await Promise.all([
            context_1.prisma.callLog.count(),
            context_1.prisma.user.count({ where: { status: { not: 'DELETED' } } }),
            context_1.prisma.callLog.findMany({
                select: { durationSeconds: true, dataUsedMegabytes: true, routePath: true, createdAt: true }
            }),
            context_1.prisma.subscription.count({ where: { status: 'ACTIVE' } })
        ]);
        const totalMinutes = allLogs.reduce((sum, l) => sum + l.durationSeconds, 0) / 60;
        const avgDurationSeconds = totalCalls > 0
            ? allLogs.reduce((sum, l) => sum + l.durationSeconds, 0) / totalCalls
            : 0;
        // Route breakdown
        const routeBreakdown = { p2p: 0, turn: 0, sfu: 0, unknown: 0 };
        for (const log of allLogs) {
            const route = log.routePath ?? 'unknown';
            if (route in routeBreakdown)
                routeBreakdown[route]++;
            else
                routeBreakdown.unknown++;
        }
        // Last 7 days call volume
        const sevenDaysAgo = new Date();
        sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
        const recentCalls = allLogs.filter(call => call.createdAt >= sevenDaysAgo);
        // Aggregate by day
        const dailyVolume = {};
        for (const call of recentCalls) {
            const day = call.createdAt.toISOString().slice(0, 10);
            dailyVolume[day] = (dailyVolume[day] || 0) + 1;
        }
        // Active users
        const activeUsers = await context_1.prisma.user.count({
            where: { status: 'ACTIVE' }
        });
        // Premium users
        const premiumUsers = await context_1.prisma.user.count({
            where: { isPremium: true, status: { not: 'DELETED' } }
        });
        res.json({
            totalCalls,
            totalUsers,
            activeUsers,
            premiumUsers,
            totalSubscriptions,
            totalMinutes: parseFloat(totalMinutes.toFixed(2)),
            avgDurationSeconds: parseFloat(avgDurationSeconds.toFixed(1)),
            routeBreakdown,
            dailyVolume
        });
    }
    catch (err) {
        console.error('Stats error:', err);
        res.status(500).json({ error: 'Failed to fetch stats' });
    }
});
// GET /api/admin/users - List all users with pagination
exports.adminRouter.get('/users', authenticateAdmin, async (req, res) => {
    try {
        const page = parseInt(req.query.page) || 1;
        const limit = parseInt(req.query.limit) || 20;
        const search = req.query.search;
        const status = req.query.status;
        const where = { status: { not: 'DELETED' } };
        if (search) {
            where.OR = [
                { username: { contains: search, mode: 'insensitive' } },
                { tellyId: { contains: search, mode: 'insensitive' } },
                { email: { contains: search, mode: 'insensitive' } }
            ];
        }
        if (status && ['ACTIVE', 'SUSPENDED', 'DELETED'].includes(status)) {
            where.status = status;
        }
        const [users, total] = await Promise.all([
            context_1.prisma.user.findMany({
                where,
                select: {
                    id: true,
                    username: true,
                    tellyId: true,
                    email: true,
                    isAdmin: true,
                    status: true,
                    isVerified: true,
                    isPremium: true,
                    freeMinutesRemaining: true,
                    createdAt: true,
                    _count: {
                        select: {
                            callsMade: true,
                            subscriptions: true
                        }
                    }
                },
                skip: (page - 1) * limit,
                take: limit,
                orderBy: { createdAt: 'desc' }
            }),
            context_1.prisma.user.count({ where })
        ]);
        res.json({
            users,
            pagination: {
                page,
                limit,
                total,
                pages: Math.ceil(total / limit)
            }
        });
    }
    catch (err) {
        console.error('Users list error:', err);
        res.status(500).json({ error: 'Failed to fetch users' });
    }
});
// PATCH /api/admin/users/:id - Update user status
exports.adminRouter.patch('/users/:id', authenticateAdmin, async (req, res) => {
    try {
        const { id } = req.params;
        const { action } = req.body;
        const user = await context_1.prisma.user.findUnique({ where: { id } });
        if (!user)
            return res.status(404).json({ error: 'User not found' });
        if (user.isAdmin && action !== 'verify' && action !== 'unverify') {
            return res.status(403).json({ error: 'Cannot modify admin user status' });
        }
        if (action === 'delete') {
            const updated = await context_1.prisma.user.update({
                where: { id },
                data: { status: 'DELETED' }
            });
            return res.json({ success: true, user: updated });
        }
        const updates = {};
        if (action === 'suspend')
            updates.status = 'SUSPENDED';
        if (action === 'activate')
            updates.status = 'ACTIVE';
        if (action === 'verify')
            updates.isVerified = true;
        if (action === 'unverify')
            updates.isVerified = false;
        if (action === 'setPremium')
            updates.isPremium = true;
        if (action === 'removePremium')
            updates.isPremium = false;
        if (Object.keys(updates).length === 0) {
            return res.status(400).json({ error: 'Invalid action' });
        }
        const updated = await context_1.prisma.user.update({
            where: { id },
            data: updates
        });
        res.json({ success: true, user: updated });
    }
    catch (err) {
        console.error('Update user error:', err);
        res.status(500).json({ error: 'Failed to modify user' });
    }
});
// GET /api/admin/users/:id/calls - Get user's call history
exports.adminRouter.get('/users/:id/calls', authenticateAdmin, async (req, res) => {
    try {
        const { id } = req.params;
        const page = parseInt(req.query.page) || 1;
        const limit = parseInt(req.query.limit) || 20;
        const [calls, total] = await Promise.all([
            context_1.prisma.callLog.findMany({
                where: {
                    OR: [{ callerId: id }, { receiverId: id }]
                },
                include: {
                    caller: { select: { id: true, username: true, tellyId: true } },
                    receiver: { select: { id: true, username: true, tellyId: true } }
                },
                skip: (page - 1) * limit,
                take: limit,
                orderBy: { createdAt: 'desc' }
            }),
            context_1.prisma.callLog.count({
                where: {
                    OR: [{ callerId: id }, { receiverId: id }]
                }
            })
        ]);
        res.json({
            calls: calls.map(call => ({
                id: call.id,
                caller: call.caller,
                receiver: call.receiver,
                durationSeconds: call.durationSeconds,
                dataUsedMegabytes: call.dataUsedMegabytes,
                routePath: call.routePath,
                createdAt: call.createdAt
            })),
            pagination: { page, limit, total, pages: Math.ceil(total / limit) }
        });
    }
    catch (err) {
        console.error('User calls error:', err);
        res.status(500).json({ error: 'Failed to fetch user calls' });
    }
});
// GET /api/admin/subscriptions - Real subscription data
exports.adminRouter.get('/subscriptions', authenticateAdmin, async (req, res) => {
    try {
        // Get real subscription stats from database
        const subs = await context_1.prisma.subscription.groupBy({
            by: ['planName', 'status'],
            _count: { userId: true },
            _sum: { price: true }
        });
        // Format plans with real data
        const plans = subs.map((s) => ({
            id: s.planName,
            name: s.planName,
            activeUsers: s.status === 'ACTIVE' ? s._count.userId : 0,
            totalSubscribers: s._count.userId,
            status: s.status,
            totalRevenue: s._sum.price || 0
        }));
        // Get total revenue from completed transactions
        const totalRevenue = await context_1.prisma.transaction.aggregate({
            where: { status: 'COMPLETED' },
            _sum: { amount: true }
        });
        res.json({
            plans,
            totalRevenue: totalRevenue._sum.amount || 0,
            activeSubscriptions: await context_1.prisma.subscription.count({ where: { status: 'ACTIVE' } })
        });
    }
    catch (err) {
        console.error('Subscriptions error:', err);
        res.status(500).json({ error: 'Failed to fetch subscriptions' });
    }
});
// GET /api/admin/routing - Real network nodes
exports.adminRouter.get('/routing', authenticateAdmin, async (req, res) => {
    try {
        const nodes = await context_1.prisma.networkNode.findMany({
            orderBy: [{ isPrimary: 'desc' }, { region: 'asc' }]
        });
        const activeRoute = nodes.find(n => n.isPrimary && n.status === 'ONLINE')
            ? `Dynamic (P2P + Fallback TURN) - Primary: ${nodes.find(n => n.isPrimary)?.region}`
            : 'Dynamic (P2P + Fallback TURN)';
        res.json({
            activeRoute,
            nodes: nodes.map((n) => ({
                id: n.id,
                region: n.region,
                type: n.type,
                health: `${n.health}%`,
                latency: `${n.latency}ms`,
                status: n.status,
                isPrimary: n.isPrimary,
                address: n.address
            }))
        });
    }
    catch (err) {
        console.error('Routing error:', err);
        res.status(500).json({ error: 'Failed to fetch routing info' });
    }
});
// PATCH /api/admin/routing/nodes/:id - Update node status
exports.adminRouter.patch('/routing/nodes/:id', authenticateAdmin, async (req, res) => {
    try {
        const { id } = req.params;
        const { status, isPrimary } = req.body;
        const updates = {};
        if (status)
            updates.status = status;
        if (typeof isPrimary === 'boolean') {
            if (isPrimary) {
                await context_1.prisma.networkNode.updateMany({
                    where: { id: { not: id } },
                    data: { isPrimary: false }
                });
            }
            updates.isPrimary = isPrimary;
        }
        const updated = await context_1.prisma.networkNode.update({
            where: { id },
            data: updates
        });
        res.json({ success: true, node: updated });
    }
    catch (err) {
        console.error('Update node error:', err);
        res.status(500).json({ error: 'Failed to update node' });
    }
});
// GET /api/admin/security - Real security data
exports.adminRouter.get('/security', authenticateAdmin, async (req, res) => {
    try {
        // Get flagged users based on reports
        const flaggedReports = await context_1.prisma.report.findMany({
            where: { status: { in: ['PENDING', 'UNDER_REVIEW'] } },
            include: {
                reportedUser: {
                    select: {
                        id: true,
                        username: true,
                        tellyId: true,
                        status: true,
                        _count: { select: { reports: true } }
                    }
                }
            }
        });
        // Get users with excessive call volume
        const highVolumeThreshold = 1000; // seconds
        const highVolumeUsers = await context_1.prisma.callLog.groupBy({
            by: ['callerId'],
            _sum: { durationSeconds: true },
            having: { durationSeconds: { _sum: { gt: highVolumeThreshold } } }
        });
        const flaggedUserIds = highVolumeUsers.map(u => u.callerId);
        const highVolumeUserData = flaggedUserIds.length > 0
            ? await context_1.prisma.user.findMany({
                where: { id: { in: flaggedUserIds }, status: { not: 'DELETED' } },
                select: { id: true, username: true, tellyId: true, status: true }
            })
            : [];
        const flaggedUsers = [
            ...flaggedReports.map(r => ({
                id: r.reportedUser.id,
                username: r.reportedUser.username,
                tellyId: r.reportedUser.tellyId,
                status: r.reportedUser.status,
                riskScore: r.reportedUser._count.reports > 2 ? 'High' : 'Medium',
                reason: `Reports: ${r.reportedUser._count.reports} pending`,
                reportId: r.id
            })),
            ...highVolumeUserData.map(u => ({
                id: u.id,
                username: u.username,
                tellyId: u.tellyId,
                status: u.status,
                riskScore: 'High',
                reason: `Excessive Call Volume (>${highVolumeThreshold}s)`
            }))
        ];
        res.json({ flaggedUsers });
    }
    catch (err) {
        console.error('Security error:', err);
        res.status(500).json({ error: 'Failed to fetch security data' });
    }
});
// GET /api/admin/compliance - Real compliance reports
exports.adminRouter.get('/compliance', authenticateAdmin, async (req, res) => {
    try {
        const reports = await context_1.prisma.report.findMany({
            include: {
                reportedUser: { select: { username: true, tellyId: true } }
            },
            orderBy: { createdAt: 'desc' }
        });
        res.json({
            reports: reports.map(r => ({
                id: `R-${r.id.slice(-4).toUpperCase()}`,
                targetUsername: r.reportedUser.username,
                targetTellyId: r.reportedUser.tellyId,
                reason: r.reason,
                status: r.status,
                resolution: r.resolution,
                timestamp: r.createdAt
            }))
        });
    }
    catch (err) {
        console.error('Compliance error:', err);
        res.status(500).json({ error: 'Failed to fetch compliance reports' });
    }
});
// PATCH /api/admin/compliance/:id - Update report status
exports.adminRouter.patch('/compliance/:id', authenticateAdmin, async (req, res) => {
    try {
        const { id } = req.params;
        const { status, resolution } = req.body;
        const updates = {};
        if (status)
            updates.status = status;
        if (resolution)
            updates.resolution = resolution;
        const updated = await context_1.prisma.report.update({
            where: { id },
            data: updates
        });
        res.json({ success: true, report: updated });
    }
    catch (err) {
        console.error('Update report error:', err);
        res.status(500).json({ error: 'Failed to update report' });
    }
});
// GET /api/admin/support - Real support tickets
exports.adminRouter.get('/support', authenticateAdmin, async (req, res) => {
    try {
        const tickets = await context_1.prisma.supportTicket.findMany({
            include: {
                user: { select: { username: true, tellyId: true } }
            },
            orderBy: { createdAt: 'desc' }
        });
        res.json({
            tickets: tickets.map(t => ({
                id: `TKT-${t.id.slice(-4).toUpperCase()}`,
                user: t.user?.username || 'Anonymous',
                userTellyId: t.user?.tellyId || 'N/A',
                issue: t.issue,
                status: t.status,
                priority: t.priority,
                response: t.response,
                timestamp: t.createdAt
            }))
        });
    }
    catch (err) {
        console.error('Support error:', err);
        res.status(500).json({ error: 'Failed to fetch support tickets' });
    }
});
// PATCH /api/admin/support/:id - Update ticket
exports.adminRouter.patch('/support/:id', authenticateAdmin, async (req, res) => {
    try {
        const { id } = req.params;
        const { status, response } = req.body;
        const updates = {};
        if (status)
            updates.status = status;
        if (response)
            updates.response = response;
        const updated = await context_1.prisma.supportTicket.update({
            where: { id },
            data: updates
        });
        res.json({ success: true, ticket: updated });
    }
    catch (err) {
        console.error('Update ticket error:', err);
        res.status(500).json({ error: 'Failed to update ticket' });
    }
});
// GET /api/admin/config - Real system configuration
exports.adminRouter.get('/config', authenticateAdmin, async (req, res) => {
    try {
        const configs = await context_1.prisma.systemConfig.findMany({
            orderBy: { key: 'asc' }
        });
        res.json({
            settings: configs.map(c => ({
                id: c.id,
                key: c.key,
                value: c.value,
                description: c.description,
                isPublic: c.isPublic
            }))
        });
    }
    catch (err) {
        console.error('Config error:', err);
        res.status(500).json({ error: 'Failed to fetch config' });
    }
});
// PATCH /api/admin/config/:id - Update system config
exports.adminRouter.patch('/config/:id', authenticateAdmin, async (req, res) => {
    try {
        const { id } = req.params;
        const { value } = req.body;
        const updated = await context_1.prisma.systemConfig.update({
            where: { id },
            data: { value }
        });
        res.json({ success: true, config: updated });
    }
    catch (err) {
        console.error('Update config error:', err);
        res.status(500).json({ error: 'Failed to update config' });
    }
});
// GET /api/admin/billing - Real billing data
exports.adminRouter.get('/billing', authenticateAdmin, async (req, res) => {
    try {
        const now = new Date();
        const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
        const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
        const [todayRevenue, monthRevenue, recentTransactions] = await Promise.all([
            context_1.prisma.transaction.aggregate({
                where: {
                    status: 'COMPLETED',
                    createdAt: { gte: today }
                },
                _sum: { amount: true }
            }),
            context_1.prisma.transaction.aggregate({
                where: {
                    status: 'COMPLETED',
                    createdAt: { gte: monthStart }
                },
                _sum: { amount: true }
            }),
            context_1.prisma.transaction.findMany({
                take: 10,
                orderBy: { createdAt: 'desc' }
            })
        ]);
        const userIds = recentTransactions.map((transaction) => transaction.userId).filter(Boolean);
        const users = userIds.length > 0
            ? await context_1.prisma.user.findMany({
                where: { id: { in: userIds } },
                select: { id: true, username: true, tellyId: true }
            })
            : [];
        const userMap = new Map(users.map((user) => [user.id, user]));
        res.json({
            revenue: {
                today: `KES ${todayRevenue._sum.amount || 0}`,
                thisMonth: `KES ${monthRevenue._sum.amount || 0}`,
                activeGateway: 'M-Pesa Daraja API'
            },
            transactions: recentTransactions.map(t => ({
                id: `TXN-${t.id.slice(-4).toUpperCase()}`,
                user: t.userId ? (userMap.get(t.userId)?.username || userMap.get(t.userId)?.tellyId || t.userId) : 'N/A',
                amount: `KES ${t.amount}`,
                plan: t.planName,
                status: t.status,
                gateway: t.gateway || 'N/A',
                timestamp: t.createdAt
            }))
        });
    }
    catch (err) {
        console.error('Billing error:', err);
        res.status(500).json({ error: 'Failed to fetch billing data' });
    }
});
// POST /api/admin/transactions - Create manual transaction
exports.adminRouter.post('/transactions', authenticateAdmin, async (req, res) => {
    try {
        const { userId, amount, planName, gateway, reference, planId } = req.body;
        const selectedPlan = planId ? (0, payments_1.getPlanById)(planId) : null;
        const transaction = await context_1.prisma.transaction.create({
            data: {
                userId,
                amount: selectedPlan?.amount || amount,
                planName: selectedPlan?.name || planName,
                status: 'PENDING',
                gateway: gateway || 'manual',
                reference: reference || `MANUAL-${Date.now()}`
            }
        });
        if (userId && selectedPlan) {
            await (0, payments_1.activateTransactionPurchase)(context_1.prisma, transaction.id);
        }
        else {
            await context_1.prisma.transaction.update({
                where: { id: transaction.id },
                data: { status: 'COMPLETED' }
            });
        }
        res.json({ success: true, transaction });
    }
    catch (err) {
        console.error('Create transaction error:', err);
        res.status(500).json({ error: 'Failed to create transaction' });
    }
});
exports.default = exports.adminRouter;
