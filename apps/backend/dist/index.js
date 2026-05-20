"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = __importDefault(require("express"));
const http_1 = __importDefault(require("http"));
const cors_1 = __importDefault(require("cors"));
const dotenv_1 = __importDefault(require("dotenv"));
const socket_1 = require("./socket");
dotenv_1.default.config();
const auth_1 = require("./routes/auth");
const users_1 = require("./routes/users");
const subscriptions_1 = require("./routes/subscriptions");
const admin_1 = require("./routes/admin");
const payments_1 = require("./routes/payments");
const calls_1 = require("./routes/calls");
const app = (0, express_1.default)();
app.use((0, cors_1.default)());
app.use(express_1.default.json());
app.use('/api/auth', auth_1.authRouter);
app.use('/api/users', users_1.usersRouter);
app.use('/api/subscriptions', subscriptions_1.subscriptionsRouter);
app.use('/api/admin', admin_1.adminRouter);
app.use('/api/payments', payments_1.paymentsRouter);
app.use('/api/calls', calls_1.callsRouter);
const server = http_1.default.createServer(app);
(0, socket_1.setupSocket)(server);
const PORT = process.env.PORT || 5001;
app.get('/health', (req, res) => {
    res.json({ status: 'ok', message: 'Telly Backend is healthy' });
});
server.listen(PORT, () => {
    console.log(`Backend server running on port ${PORT}`);
});
