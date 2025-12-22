const express = require('express');
const router = express.Router();
const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient();

// Middleware to check if authenticated (basic check for now, can be expanded)
const authenticate = (req, res, next) => {
    // In a real app, verify JWT here. 
    // For MVP speed, we'll assume the frontend sends the user ID if needed, 
    // or checks the token validity.
    // Ideally: const token = req.headers.authorization?.split(' ')[1]; ...
    next();
};

// GET Active Parties
router.get('/active', authenticate, async (req, res) => {
    try {
        const parties = await prisma.party.findMany({
            where: { archived: false },
            orderBy: { arrival_time: 'asc' },
        });
        res.json(parties);
    } catch (error) {
        res.status(500).json({ error: 'Failed to fetch parties' });
    }
});

// GET Archived Parties
router.get('/archived', authenticate, async (req, res) => {
    try {
        const parties = await prisma.party.findMany({
            where: { archived: true },
            orderBy: { seated_time: 'desc' },
        });
        res.json(parties);
    } catch (error) {
        res.status(500).json({ error: 'Failed to fetch archive' });
    }
});

// CREATE Party
router.post('/', authenticate, async (req, res) => {
    const { party_name, party_size, phone_number, created_by } = req.body;

    if (!party_name || !party_size || !created_by) {
        return res.status(400).json({ error: 'Missing required fields' });
    }

    try {
        const party = await prisma.party.create({
            data: {
                party_name,
                party_size: parseInt(party_size),
                phone_number,
                created_by,
                status: 'not_seated',
            },
        });
        res.status(201).json(party);
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Failed to create party' });
    }
});

// UPDATE Party Status
router.patch('/:id', authenticate, async (req, res) => {
    const { id } = req.params;
    const { status } = req.body;

    try {
        const updateData = { status };

        if (status === 'seated') {
            updateData.seated_time = new Date();
            updateData.archived = true;
        } else if (status === 'no_show') {
            updateData.archived = true; // Archive no-shows

            // Log no-show event to SMSLog
            await prisma.sMSLog.create({
                data: {
                    party_id: id,
                    message_type: 'no_show',
                    delivery_status: 'logged',
                }
            });
        } else {
            updateData.archived = false; // Ensure un-seating restores to active list
            updateData.seated_time = null; // Clear seated time
        }

        const party = await prisma.party.update({
            where: { id },
            data: updateData,
        });
        res.json(party);
    } catch (error) {
        res.status(500).json({ error: 'Failed to update party' });
    }
});


// DELETE Party
router.delete('/:id', authenticate, async (req, res) => {
    const { id } = req.params;
    try {
        await prisma.party.delete({ where: { id } });
        res.json({ success: true });
    } catch (error) {
        res.status(500).json({ error: 'Failed to delete party' });
    }
});

module.exports = router;
