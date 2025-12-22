const express = require('express');
const router = express.Router();
const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient();

// Twilio webhook endpoint for incoming SMS
router.post('/twilio/sms', async (req, res) => {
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

        // Update the SMS log with customer reply
        await prisma.sMSLog.update({
            where: { id: recentSMS.id },
            data: {
                customer_reply: Body,
                reply_received_at: new Date()
            }
        });

        console.log(`[Webhook] ✅ Logged reply for ${party.party_name}: "${Body}"`);

        // Check if reply is a confirmation (YES, Y, CONFIRM, etc.) - case insensitive
        const isConfirmation = /^(yes|y|confirm|ok|yeah|yep|sure)$/i.test(Body.trim());

        if (isConfirmation && recentSMS.message_type === 'confirmation') {
            // Delete any existing warning for this party
            await prisma.sMSLog.deleteMany({
                where: {
                    party_id: party.id,
                    message_type: 'warning_no_response'
                }
            });
            console.log(`[Webhook] Removed warning for ${party.party_name} (confirmed)`);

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
