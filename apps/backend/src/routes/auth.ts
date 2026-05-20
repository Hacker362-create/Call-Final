import { Router } from 'express';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { prisma } from '../context';

export const authRouter = Router();

const shouldExposeResetToken = process.env.EXPOSE_RESET_TOKEN === 'true' || process.env.NODE_ENV !== 'production';

function generateTellyId(username: string): string {
    // Simple algorithm: lowercase letters only + random 4 digits
    const base = username.toLowerCase().replace(/[^a-z]/g, '').substring(0, 8);
    const randomNum = Math.floor(1000 + Math.random() * 9000);
    return `${base || 'user'}${randomNum}`;
}

authRouter.post('/register', async (req, res) => {
    try {
        const { username, password, email } = req.body;

        if (!username || !password) {
            return res.status(400).json({ error: 'Username and password required' });
        }

        // Check if username already exists
        const existingUser = await prisma.user.findUnique({ where: { username } });
        if (existingUser) {
            return res.status(400).json({ error: 'Username already taken' });
        }

        // Check if email already exists (if provided)
        if (email) {
            const existingEmail = await prisma.user.findUnique({ where: { email } });
            if (existingEmail) {
                return res.status(400).json({ error: 'Email already registered' });
            }
        }

        const passwordHash = await bcrypt.hash(password, 10);
        const tellyId = generateTellyId(username);

        const user = await prisma.user.create({
            data: {
                username,
                tellyId,
                passwordHash,
                email: email || null,
            }
        });

        const token = jwt.sign({ userId: user.id, tellyId: user.tellyId, isAdmin: user.isAdmin }, process.env.JWT_SECRET || 'secret');

        res.json({ user: { id: user.id, username: user.username, tellyId: user.tellyId, isAdmin: user.isAdmin, email: user.email }, token });
    } catch (error) {
        console.error('Registration error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

authRouter.post('/login', async (req, res) => {
    try {
        const { username, password } = req.body;

        const user = await prisma.user.findFirst({
            where: {
                OR: [
                    { username },
                    { email: username }
                ]
            }
        });
        if (!user) {
            return res.status(401).json({ error: 'Invalid credentials' });
        }

        const valid = await bcrypt.compare(password, user.passwordHash);
        if (!valid) {
            return res.status(401).json({ error: 'Invalid credentials' });
        }

        const token = jwt.sign({ userId: user.id, tellyId: user.tellyId, isAdmin: user.isAdmin }, process.env.JWT_SECRET || 'secret');

        res.json({ user: { id: user.id, username: user.username, tellyId: user.tellyId, isAdmin: user.isAdmin }, token });
    } catch (error) {
        console.error('Login error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

// POST /api/auth/forgot-password - Request password reset
authRouter.post('/forgot-password', async (req, res) => {
    try {
        const { username, email } = req.body;

        if (!username && !email) {
            return res.status(400).json({ error: 'Username or email required' });
        }

        const user = await prisma.user.findFirst({
            where: {
                AND: [
                    { status: 'ACTIVE' },
                    {
                        OR: [
                            { username },
                            { email }
                        ]
                    }
                ]
            }
        });

        if (!user) {
            // Don't reveal if user exists or not for security
            return res.json({ message: 'If the account exists, a password reset link has been sent.' });
        }

        // Generate a simple reset token (in production, use a proper token service)
        const resetToken = jwt.sign(
            { userId: user.id, type: 'password-reset' },
            process.env.JWT_SECRET || 'secret',
            { expiresIn: '1h' }
        );

        const responsePayload: Record<string, any> = {
            message: 'Password reset token generated.',
            userId: user.id,
            username: user.username
        };

        if (shouldExposeResetToken) {
            responsePayload.resetToken = resetToken;
        }

        res.json(responsePayload);
    } catch (error) {
        console.error('Forgot password error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

// POST /api/auth/reset-password - Reset password with token
authRouter.post('/reset-password', async (req, res) => {
    try {
        const { token, newPassword } = req.body;

        if (!token || !newPassword) {
            return res.status(400).json({ error: 'Token and new password required' });
        }

        if (newPassword.length < 6) {
            return res.status(400).json({ error: 'Password must be at least 6 characters' });
        }

        // Verify the reset token
        const payload = jwt.verify(token, process.env.JWT_SECRET || 'secret') as any;
        
        if (payload.type !== 'password-reset') {
            return res.status(400).json({ error: 'Invalid token type' });
        }

        // Hash the new password
        const passwordHash = await bcrypt.hash(newPassword, 10);

        // Update the user's password
        await prisma.user.update({
            where: { id: payload.userId },
            data: { passwordHash }
        });

        res.json({ message: 'Password reset successful. You can now log in with your new password.' });
    } catch (error: any) {
        if (error.name === 'JsonWebTokenError' || error.name === 'TokenExpiredError') {
            return res.status(400).json({ error: 'Invalid or expired reset token' });
        }
        console.error('Reset password error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});
