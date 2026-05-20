import express from 'express';
import http from 'http';
import cors from 'cors';
import dotenv from 'dotenv';
import { setupSocket } from './socket';

dotenv.config();

import { authRouter } from './routes/auth';
import { usersRouter } from './routes/users';
import { subscriptionsRouter } from './routes/subscriptions';
import { adminRouter } from './routes/admin';
import { paymentsRouter } from './routes/payments';
import { callsRouter } from './routes/calls';

const app = express();
app.use(cors());
app.use(express.json());

app.use('/api/auth', authRouter);
app.use('/api/users', usersRouter);
app.use('/api/subscriptions', subscriptionsRouter);
app.use('/api/admin', adminRouter);
app.use('/api/payments', paymentsRouter);
app.use('/api/calls', callsRouter);

const server = http.createServer(app);
setupSocket(server);

const PORT = process.env.PORT || 5001;

app.get('/health', (req, res) => {
    res.json({ status: 'ok', message: 'Telly Backend is healthy' });
});

server.listen(PORT, () => {
    console.log(`Backend server running on port ${PORT}`);
});
