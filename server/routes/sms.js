const express = require('express');
const router = express.Router();
const { PrismaClient } = require('@prisma/client');
const twilio = require('twilio');
const authenticate = require('../middleware/authenticate');
const { isConfirmed } = require('../lib/replies');

const prisma = new PrismaClient();

// Initialize Twilio Client
// In a real app, these should be environment variables.
// If not present, we can log to console for dev/demo purposes.
const accountSid = process.env.TWILIO_ACCOUNT_SID;
const authToken = process.env.TWILIO_AUTH_TOKEN;
const twilioPhoneNumber = process.env.TWILIO_PHONE_NUMBER;

let client;
if (accountSid && authToken && twilioPhoneNumber) {
    client = twilio(accountSid, authToken);
} else {
    console.warn("Twilio credentials missing. SMS will be logged to console only.");
}

// Helper to send SMS
const sendSMS = async (to, body) => {
    if (client) {
        return await client.messages.create({
            body,
            from: twilioPhoneNumber,
            to
        });
    } else {
        // Simulator
        console.log(`[Twilio Simulator] Sending to ${to}: ${body}`);
        return { sid: 'SIMULATED_SID_' + Date.now(), status: 'sent (simulated)' };
    }
};

// GET Message History for a Party
router.get('/:partyId/history', authenticate, async (req, res) => {
    const { partyId } = req.params;
    try {
        const logs = await prisma.sMSLog.findMany({
            where: { party_id: partyId },
            orderBy: { sent_at: 'asc' },
        });
        res.json(logs.map(log => ({ ...log, confirmed: isConfirmed(log.customer_reply) })));
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Failed to fetch messages' });
    }
});

// SEND Confirmation Text
router.post('/:partyId/confirmation', authenticate, async (req, res) => {
    const { partyId } = req.params;

    try {
        const party = await prisma.party.findUnique({ where: { id: partyId } });
        if (!party || !party.phone_number) {
            return res.status(400).json({ error: 'Party not found or no phone number' });
        }

        const message = `Hello! Your table at MR. CHEF's will be ready soon. Reply "YES" within 15 minutes to confirm your place on the waitlist.`;

        const smsResponse = await sendSMS(party.phone_number, message);

        // Log to DB
        const log = await prisma.sMSLog.create({
            data: {
                party_id: party.id,
                message_type: 'confirmation',
                delivery_status: smsResponse.status || 'sent',
                twilio_message_id: smsResponse.sid,
            },
        });

        res.json({ success: true, log });
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Failed to send SMS' });
    }
});

// SEND Table Ready Text
router.post('/:partyId/ready', authenticate, async (req, res) => {
    const { partyId } = req.params;

    try {
        const party = await prisma.party.findUnique({ where: { id: partyId } });
        if (!party || !party.phone_number) {
            return res.status(400).json({ error: 'Party not found or no phone number' });
        }

        const message = `Hello! Your table at MR. CHEF's is now ready. Please see the host stand within 15 minutes to be seated.`;

        const smsResponse = await sendSMS(party.phone_number, message);

        // Log to DB
        const log = await prisma.sMSLog.create({
            data: {
                party_id: party.id,
                message_type: 'table_ready',
                delivery_status: smsResponse.status || 'sent',
                twilio_message_id: smsResponse.sid,
            },
        });

        res.json({ success: true, log });
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Failed to send SMS' });
    }
});

module.exports = router;
