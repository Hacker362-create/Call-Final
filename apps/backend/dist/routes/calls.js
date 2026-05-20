"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.callsRouter = void 0;
const express_1 = require("express");
const context_1 = require("../context");
const jsonwebtoken_1 = __importDefault(require("jsonwebtoken"));
exports.callsRouter = (0, express_1.Router)();
// Middleware to verify token
const authenticate = (req, res, next) => {
    const token = req.headers.authorization?.split(' ')[1];
    if (!token)
        return res.status(401).json({ error: 'No token provided' });
    try {
        const payload = jsonwebtoken_1.default.verify(token, process.env.JWT_SECRET || 'secret');
        req.user = payload;
        next();
    }
    catch (error) {
        return res.status(401).json({ error: 'Invalid token' });
    }
};
// GET /api/calls/history - Get user's call history
exports.callsRouter.get('/history', authenticate, async (req, res) => {
    try {
        const userId = req.user.userId;
        const { limit = 50, offset = 0, type = 'all', status = 'all' } = req.query;
        const where = {
            OR: [
                { callerId: userId },
                { receiverId: userId }
            ]
        };
        // Filter by type (audio/video)
        if (type && type !== 'all') {
            // We'd need to add type field to CallLog model first
        }
        // Filter by status
        if (status && status !== 'all') {
            // We'd need to add status field to CallLog model first
        }
        const calls = await context_1.prisma.callLog.findMany({
            where,
            include: {
                caller: {
                    select: { id: true, username: true, tellyId: true, avatarUrl: true }
                },
                receiver: {
                    select: { id: true, username: true, tellyId: true, avatarUrl: true }
                }
            },
            orderBy: { createdAt: 'desc' },
            take: parseInt(limit),
            skip: parseInt(offset)
        });
        const total = await context_1.prisma.callLog.count({ where });
        // Transform data for frontend
        const formattedCalls = calls.map(call => ({
            id: call.id,
            type: call.callerId === userId ? 'outgoing' : 'incoming',
            contact: call.callerId === userId ? call.receiver : call.caller,
            duration: call.durationSeconds,
            dataUsed: call.dataUsedMegabytes,
            routePath: call.routePath,
            jitterAvg: call.jitterAvg,
            packetLoss: call.packetLoss,
            timestamp: call.createdAt
        }));
        res.json({
            calls: formattedCalls,
            total,
            limit: parseInt(limit),
            offset: parseInt(offset)
        });
    }
    catch (error) {
        console.error('Error fetching call history:', error);
        res.status(500).json({ error: 'Failed to fetch call history' });
    }
});
// GET /api/calls/stats - Get call statistics
exports.callsRouter.get('/stats', authenticate, async (req, res) => {
    try {
        const userId = req.user.userId;
        // Get total calls
        const totalCalls = await context_1.prisma.callLog.count({
            where: {
                OR: [
                    { callerId: userId },
                    { receiverId: userId }
                ]
            }
        });
        // Get total duration
        const calls = await context_1.prisma.callLog.findMany({
            where: {
                OR: [
                    { callerId: userId },
                    { receiverId: userId }
                ]
            },
            select: {
                durationSeconds: true,
                dataUsedMegabytes: true
            }
        });
        const totalDuration = calls.reduce((sum, call) => sum + call.durationSeconds, 0);
        const totalDataUsed = calls.reduce((sum, call) => sum + call.dataUsedMegabytes, 0);
        // Get calls by route
        const routeStats = await context_1.prisma.callLog.groupBy({
            by: ['routePath'],
            _count: true,
            where: {
                OR: [
                    { callerId: userId },
                    { receiverId: userId }
                ]
            }
        });
        // Get this month's calls
        const startOfMonth = new Date();
        startOfMonth.setDate(1);
        startOfMonth.setHours(0, 0, 0, 0);
        const monthCalls = await context_1.prisma.callLog.count({
            where: {
                OR: [
                    { callerId: userId },
                    { receiverId: userId }
                ],
                createdAt: { gte: startOfMonth }
            }
        });
        res.json({
            totalCalls,
            totalDuration,
            totalDataUsed: Math.round(totalDataUsed * 100) / 100,
            routeStats: routeStats.map(r => ({
                route: r.routePath || 'unknown',
                count: r._count
            })),
            monthCalls
        });
    }
    catch (error) {
        console.error('Error fetching call stats:', error);
        res.status(500).json({ error: 'Failed to fetch call statistics' });
    }
});
// GET /api/calls/:id - Get specific call details
exports.callsRouter.get('/:id', authenticate, async (req, res) => {
    try {
        const userId = req.user.userId;
        const callId = req.params.id;
        const call = await context_1.prisma.callLog.findFirst({
            where: {
                id: callId,
                OR: [
                    { callerId: userId },
                    { receiverId: userId }
                ]
            },
            include: {
                caller: {
                    select: { id: true, username: true, tellyId: true, avatarUrl: true, email: true }
                },
                receiver: {
                    select: { id: true, username: true, tellyId: true, avatarUrl: true, email: true }
                }
            }
        });
        if (!call) {
            return res.status(404).json({ error: 'Call not found' });
        }
        const callDetails = {
            id: call.id,
            type: call.callerId === userId ? 'outgoing' : 'incoming',
            contact: call.callerId === userId ? call.receiver : call.caller,
            duration: call.durationSeconds,
            dataUsed: call.dataUsedMegabytes,
            routePath: call.routePath,
            jitterAvg: call.jitterAvg,
            packetLoss: call.packetLoss,
            timestamp: call.createdAt
        };
        res.json(callDetails);
    }
    catch (error) {
        console.error('Error fetching call details:', error);
        res.status(500).json({ error: 'Failed to fetch call details' });
    }
});
// DELETE /api/calls/:id - Delete a call record
exports.callsRouter.delete('/:id', authenticate, async (req, res) => {
    try {
        const userId = req.user.userId;
        const callId = req.params.id;
        // Verify user owns this call
        const call = await context_1.prisma.callLog.findFirst({
            where: {
                id: callId,
                OR: [
                    { callerId: userId },
                    { receiverId: userId }
                ]
            }
        });
        if (!call) {
            return res.status(404).json({ error: 'Call not found' });
        }
        await context_1.prisma.callLog.delete({
            where: { id: callId }
        });
        res.json({ message: 'Call record deleted successfully' });
    }
    catch (error) {
        console.error('Error deleting call record:', error);
        res.status(500).json({ error: 'Failed to delete call record' });
    }
});
// POST /api/calls/log - Log a new call (used by signaling server)
exports.callsRouter.post('/log', authenticate, async (req, res) => {
    try {
        const { receiverId, durationSeconds, dataUsedMegabytes, routePath, jitterAvg, packetLoss } = req.body;
        const callerId = req.user.userId;
        const call = await context_1.prisma.callLog.create({
            data: {
                callerId,
                receiverId,
                durationSeconds,
                dataUsedMegabytes,
                routePath,
                jitterAvg,
                packetLoss
            },
            include: {
                caller: { select: { id: true, username: true, tellyId: true } },
                receiver: { select: { id: true, username: true, tellyId: true } }
            }
        });
        res.json({ message: 'Call logged successfully', call });
    }
    catch (error) {
        console.error('Error logging call:', error);
        res.status(500).json({ error: 'Failed to log call' });
    }
});
