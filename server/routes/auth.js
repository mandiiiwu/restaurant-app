const express = require('express');
const router = express.Router();
const { PrismaClient } = require('@prisma/client');
const jwt = require('jsonwebtoken');

const prisma = new PrismaClient();

// There is one login, set by ADMIN_USERNAME and ADMIN_PASSWORD in the environment.
router.post('/login', async (req, res) => {
    const { username, password } = req.body || {};
    const { ADMIN_USERNAME, ADMIN_PASSWORD, JWT_SECRET } = process.env;

    if (!ADMIN_USERNAME || !ADMIN_PASSWORD || !JWT_SECRET) {
        console.error('Set ADMIN_USERNAME, ADMIN_PASSWORD and JWT_SECRET to enable login.');
        return res.status(500).json({ error: 'Login is not set up on the server' });
    }

    if (username !== ADMIN_USERNAME || password !== ADMIN_PASSWORD) {
        return res.status(401).json({ error: 'Invalid credentials' });
    }

    try {
        // Parties belong to a user row, so make sure this login has one.
        const user = await prisma.user.upsert({
            where: { username },
            update: { last_login: new Date() },
            create: { username, password_hash: 'set-in-environment', last_login: new Date() },
        });

        const token = jwt.sign({ userId: user.id, username }, JWT_SECRET, { expiresIn: '30d' });
        res.json({ token, user: { id: user.id, username } });
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Server error' });
    }
});

module.exports = router;
