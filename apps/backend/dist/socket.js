"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.presence = exports.activeSessions = void 0;
exports.setupSocket = setupSocket;
const socket_io_1 = require("socket.io");
const context_1 = require("./context");
const uuid_1 = require("uuid");
const presence = new Map();
exports.presence = presence;
const activeSessions = new Map();
exports.activeSessions = activeSessions;
function setupSocket(server) {
    const io = new socket_io_1.Server(server, { cors: { origin: "*", methods: ["GET", "POST"] } });
    io.on('connection', (socket) => {
        socket.on('join', async ({ userId, username, tellyId, room }) => {
            socket.join(room);
            presence.set(socket.id, { userId, username, tellyId, room, status: 'available' });
            const roomUsers = Array.from(presence.entries())
                .filter(([id, data]) => data.room === room && id !== socket.id)
                .map(([id, data]) => ({ socketId: id, ...data }));
            socket.emit('room-users', roomUsers);
            socket.to(room).emit('user-joined', { username, tellyId, socketId: socket.id, userId, status: 'available' });
        });
        // 1. AUTHORITATIVE CALL REQUEST (Server validates & establishes session)
        socket.on('call:request', async ({ receiverSocketId, type }) => {
            const callerData = presence.get(socket.id);
            const receiverData = presence.get(receiverSocketId);
            if (!callerData || !receiverData)
                return socket.emit('call:error', { error: 'Specific user is currently offline' });
            if (receiverData.status === 'busy')
                return socket.emit('call:error', { error: 'Contact is currently busy' });
            const isReceiverBusy = Array.from(activeSessions.values()).some(s => (s.callerId === receiverData.userId || s.receiverId === receiverData.userId) && s.status !== 'ended');
            if (isReceiverBusy)
                return socket.emit('call:error', { error: 'Contact is currently busy' });
            const caller = await context_1.prisma.user.findUnique({ where: { id: callerData.userId }, include: { subscriptions: true } });
            if (!caller)
                return;
            const hasActiveSub = caller.subscriptions.some(s => s.status === 'ACTIVE' && s.expiresAt > new Date());
            if (!hasActiveSub && caller.freeMinutesRemaining <= 0) {
                return socket.emit('call:error', { error: 'Insufficient minutes or subscription required' });
            }
            const sessionId = (0, uuid_1.v4)();
            activeSessions.set(sessionId, {
                sessionId,
                callerSocketId: socket.id,
                receiverSocketId,
                callerId: callerData.userId,
                receiverId: receiverData.userId,
                status: 'ringing',
                type,
                startedAt: Date.now(),
                jitterSamples: [],
                routePath: 'p2p'
            });
            // Dictate incoming call state directly to receiver
            io.to(receiverSocketId).emit('call:incoming', {
                sessionId,
                callerSocketId: socket.id,
                callerName: callerData.username,
                callerTellyId: callerData.tellyId,
                type
            });
            socket.emit('call:assigned', { sessionId });
        });
        // 2. RECEIVER ACCEPTS CALL
        socket.on('call:accept', ({ sessionId }) => {
            const session = activeSessions.get(sessionId);
            if (!session || session.status !== 'ringing')
                return;
            session.status = 'active';
            session.startedAt = Date.now(); // Reset timer accurately
            // Mark both parties busy
            const callerPresence = presence.get(session.callerSocketId);
            const receiverPresence = presence.get(session.receiverSocketId);
            if (callerPresence) {
                callerPresence.status = 'busy';
                io.to(callerPresence.room).emit('user-status', { socketId: session.callerSocketId, status: 'busy' });
            }
            if (receiverPresence) {
                receiverPresence.status = 'busy';
                io.to(receiverPresence.room).emit('user-status', { socketId: session.receiverSocketId, status: 'busy' });
            }
            io.to(session.callerSocketId).emit('call:accepted', { sessionId, receiverSocketId: socket.id });
        });
        // 3. DECLINE OR TIME OUT
        socket.on('call:decline', ({ sessionId }) => {
            const session = activeSessions.get(sessionId);
            if (!session)
                return;
            const targetSocketId = socket.id === session.callerSocketId ? session.receiverSocketId : session.callerSocketId;
            io.to(targetSocketId).emit('call:declined', { sessionId });
            activeSessions.delete(sessionId);
        });
        // 3b. CLIENT TELEMETRY REPORT (jitter + route path updates during call)
        socket.on('call:telemetry', ({ sessionId, jitter, routePath }) => {
            const session = activeSessions.get(sessionId);
            if (!session || session.status !== 'active')
                return;
            if (jitter != null)
                session.jitterSamples.push(jitter);
            if (routePath)
                session.routePath = routePath;
        });
        // 4. P2P RELAY ROUTING (Only routed if authoritative session exists)
        socket.on('offer', ({ offer, to, type, sessionId }) => {
            const env = activeSessions.get(sessionId);
            if (env && env.status === 'active')
                io.to(to).emit('offer', { offer, from: socket.id, type, sessionId });
        });
        socket.on('answer', ({ answer, to, sessionId }) => {
            io.to(to).emit('answer', { answer, from: socket.id, sessionId });
        });
        socket.on('ice-candidate', ({ candidate, to }) => {
            io.to(to).emit('ice-candidate', { candidate, from: socket.id });
        });
        // 5. GRACEFUL HANGUP — emits call:summary to both sides
        socket.on('call:end', async ({ sessionId }) => {
            const session = activeSessions.get(sessionId);
            if (!session)
                return;
            const targetSocketId = socket.id === session.callerSocketId ? session.receiverSocketId : session.callerSocketId;
            let durationSeconds = 0;
            let dataUsedMegabytes = 0;
            let jitterAvg = null;
            if (session.status === 'active') {
                durationSeconds = Math.floor((Date.now() - session.startedAt) / 1000);
                // True low-data tuning: Opus ~12-16kbps total + DTX -> ~0.15 MB per minute
                dataUsedMegabytes = parseFloat(((durationSeconds / 60) * 0.15).toFixed(3));
                jitterAvg = session.jitterSamples.length > 0
                    ? session.jitterSamples.reduce((a, b) => a + b, 0) / session.jitterSamples.length
                    : null;
                try {
                    await context_1.prisma.callLog.create({
                        data: {
                            callerId: session.callerId,
                            receiverId: session.receiverId,
                            durationSeconds,
                            dataUsedMegabytes,
                            routePath: session.routePath,
                            jitterAvg
                        }
                    });
                    const caller = await context_1.prisma.user.findUnique({ where: { id: session.callerId } });
                    if (caller && caller.freeMinutesRemaining > 0 && !caller.isPremium) {
                        await context_1.prisma.user.update({
                            where: { id: session.callerId },
                            data: { freeMinutesRemaining: Math.max(0, caller.freeMinutesRemaining - Math.ceil(durationSeconds / 60)) }
                        });
                    }
                }
                catch (e) { }
            }
            // Restore presence status to available
            const restoreAvailable = (socketId) => {
                const p = presence.get(socketId);
                if (p) {
                    p.status = 'available';
                    io.to(p.room).emit('user-status', { socketId, status: 'available' });
                }
            };
            restoreAvailable(socket.id);
            restoreAvailable(targetSocketId);
            // Emit summary to both parties
            const summary = { durationSeconds, dataUsedMegabytes, routePath: session.routePath };
            socket.emit('call:summary', summary);
            io.to(targetSocketId).emit('call:summary', summary);
            io.to(targetSocketId).emit('call:ended');
            activeSessions.delete(sessionId);
        });
        socket.on('disconnect', () => {
            const userData = presence.get(socket.id);
            if (userData) {
                userData.lastSeen = Date.now();
                socket.to(userData.room).emit('user-left', { socketId: socket.id, username: userData.username });
                presence.delete(socket.id);
            }
            // Sweep orphaned sessions
            for (const [sId, s] of activeSessions.entries()) {
                if (s.callerSocketId === socket.id || s.receiverSocketId === socket.id) {
                    const target = s.callerSocketId === socket.id ? s.receiverSocketId : s.callerSocketId;
                    // Restore available for the surviving party
                    const p = presence.get(target);
                    if (p) {
                        p.status = 'available';
                        io.to(p.room).emit('user-status', { socketId: target, status: 'available' });
                    }
                    io.to(target).emit('call:declined', { sessionId: sId });
                    activeSessions.delete(sId);
                }
            }
        });
    });
    // Expose live user count for admin stats
    io.getPresenceCount = () => presence.size;
    return io;
}
