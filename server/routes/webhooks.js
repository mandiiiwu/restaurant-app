const express = require('express');
const router = express.Router();
const { PrismaClient } = require('@prisma/client');
const twilio = require('twilio');
const { classifyReply } = require('../lib/replies');

const prisma = new PrismaClient();

// Only accept requests signed by Twilio (uses TWILIO_AUTH_TOKEN).
// Twilio signs the public https address; hosts like Render forward it to us as http.
const fromTwilio = twilio.webhook({ protocol: 'https' });

// Twilio webhook endpoint for incoming SMS
router.post('/twilio/sms', fromTwilio, async (req, res) => {
    try {
        const { Body, From, To } = req.body;

        console.log(`[Webhook] Received SMS from ${From}: "${Body}"`);

        // Normalize phone number (remove +1, spaces, dashes)
        const normalizedFrom = From.replace(/[\s\-\+]/g, '');

        // Find party by phone number
        const party = await prisma.party.findFirst({
            where: {
                phone_number: {
                    contains: normalizedFrom.slice(-10) // Match last 10 digits
                },
                status: 'not_seated' // Only active parties
            },
            orderBy: {
                arrival_time: 'desc' // Get most recent if multiple matches
            }
        });

        if (!party) {
            console.log(`[Webhook] No active party found for ${From}`);
            // Still return success to Twilio
            return res.type('text/xml').send('<?xml version="1.0" encoding="UTF-8"?><Response></Response>');
        }

        // Find the most recent confirmation or table_ready SMS for this party
        const recentSMS = await prisma.sMSLog.findFirst({
            where: {
                party_id: party.id,
                message_type: {
                    in: ['confirmation', 'table_ready']
                }
            },
            orderBy: {
                sent_at: 'desc'
            }
        });

        if (!recentSMS) {
            console.log(`[Webhook] No recent SMS found for party ${party.party_name}`);
            return res.type('text/xml').send('<?xml version="1.0" encoding="UTF-8"?><Response></Response>');
        }

        // Save the reply, keeping any earlier ones (one per line)
        const reply = Body.replace(/\s+/g, ' ').trim() || '(no text)';
        await prisma.sMSLog.update({
            where: { id: recentSMS.id },
            data: {
                customer_reply: recentSMS.customer_reply ? `${recentSMS.customer_reply}\n${reply}` : reply,
                reply_received_at: new Date()
            }
        });

        console.log(`[Webhook] ✅ Logged reply for ${party.party_name}: "${Body}"`);

        // The guest responded, so clear any "no response" warning
        await prisma.sMSLog.deleteMany({
            where: {
                party_id: party.id,
                message_type: 'warning_no_response'
            }
        });

        if (classifyReply(reply) === 'yes' && recentSMS.message_type === 'confirmation') {
            // Send auto-reply confirming their spot
            const confirmationMessage = `Thank you for confirming! Your spot on the waitlist at MR. CHEF's is secured. You will receive another message once your table is ready. \n\nPlease note: once notified, you will have 15 minutes to arrive before your seat is forfeited.`;

            res.type('text/xml').send(`<?xml version="1.0" encoding="UTF-8"?><Response><Message>${confirmationMessage}</Message></Response>`);
        } else {
            // Return empty TwiML response (no auto-reply for other messages)
            res.type('text/xml').send('<?xml version="1.0" encoding="UTF-8"?><Response></Response>');
        }
    } catch (error) {
        console.error('[Webhook] Error:', error);
        // Still return success to Twilio to avoid retries
        res.type('text/xml').send('<?xml version="1.0" encoding="UTF-8"?><Response></Response>');
    }
});

module.exports = router;
