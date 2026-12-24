const express = require('express');
const router = express.Router();
const { PrismaClient } = require('@prisma/client');
const authenticate = require('../middleware/authenticate');
const { sendSMS } = require('../lib/sendSMS');
const { summarizeParty, withTexts } = require('../lib/partySummary');

const prisma = new PrismaClient();

const GREETING = `Thank you for choosing MR. CHEF's! You are now on the waitlist.

NO REPLY IS NEEDED FROM YOU AT THIS MOMENT; we will text you when your table is almost ready. Please reply to that text within 15 minutes to confirm your spot on the waitlist, or it will be forfeited.

To avoid crowding, please wait in your car or nearby, not inside or on the patio dining area.`;

// Texts a newly added party. A failed text is logged for the host to see; the party stays on the list.
const sendGreeting = async (party) => {
    let sms;
    try {
        sms = await sendSMS(party.phone_number, GREETING);
    } catch (error) {
        console.error('Greeting failed:', error.message);
        sms = { status: 'failed' };
    }
    await prisma.sMSLog.create({
        data: {
            party_id: party.id,
            message_type: 'greeting',
            delivery_status: sms.status || 'sent',
            twilio_message_id: sms.sid,
        },
    });
};

// GET Active Parties
router.get('/active', authenticate, async (req, res) => {
    try {
        const parties = await prisma.party.findMany({
            where: { archived: false },
            orderBy: { arrival_time: 'asc' },
            include: withTexts,
        });
        res.json(parties.map(summarizeParty));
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
            include: withTexts,
        });
        res.json(parties.map(summarizeParty));
    } catch (error) {
        res.status(500).json({ error: 'Failed to fetch archive' });
    }
});

// CREATE Party
router.post('/', authenticate, async (req, res) => {
    const { party_name, party_size, phone_number } = req.body;

    if (!party_name || !party_size) {
        return res.status(400).json({ error: 'Missing required fields' });
    }

    try {
        const party = await prisma.party.create({
            data: {
                party_name,
                party_size: parseInt(party_size),
                phone_number,
                created_by: req.user.userId,
                status: 'not_seated',
            },
        });
        res.status(201).json(party);

        // Sent after responding so the host never waits on the text.
        if (party.phone_number) sendGreeting(party).catch(console.error);
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Failed to create party' });
    }
});

// UPDATE Party
router.patch('/:id', authenticate, async (req, res) => {
    const { id } = req.params;
    const { status, party_name, party_size, phone_number } = req.body;

    try {
        const updateData = {};

        if (status !== undefined) {
            updateData.status = status;
            if (status === 'seated') {
                updateData.seated_time = new Date();
                updateData.archived = true;
            } else if (status === 'no_show') {
                updateData.archived = true;
                await prisma.sMSLog.create({
                    data: {
                        party_id: id,
                        message_type: 'no_show',
                        delivery_status: 'logged',
                    }
                });
            } else {
                updateData.archived = false;
                updateData.seated_time = null;
            }
        }

        if (party_name !== undefined) updateData.party_name = party_name;
        if (party_size !== undefined) updateData.party_size = parseInt(party_size);
        if (phone_number !== undefined) updateData.phone_number = phone_number;

        const party = await prisma.party.update({
            where: { id },
            data: updateData,
        });
        res.json(party);
    } catch (error) {
        console.error('Update error:', error);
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
