const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient();

// Configuration
const WARNING_THRESHOLD_MINUTES = parseInt(process.env.AUTO_CONFIRM_MINUTES || '15');

// Main scheduler function - checks for overdue SMS responses
const checkForWarnings = async () => {
    try {
        const now = new Date();
        const thresholdTime = new Date(now.getTime() - WARNING_THRESHOLD_MINUTES * 60 * 1000);

        console.log(`[Warning Scheduler] Checking... (threshold: ${WARNING_THRESHOLD_MINUTES} min, cutoff time: ${thresholdTime.toLocaleTimeString()})`);

        // Find all confirmation and table_ready SMS sent more than threshold minutes ago
        const overdueSMS = await prisma.sMSLog.findMany({
            where: {
                message_type: {
                    in: ['confirmation', 'table_ready']
                },
                sent_at: {
                    lte: thresholdTime
                }
            },
            include: {
                party: true
            }
        });

        console.log(`[Warning Scheduler] Found ${overdueSMS.length} overdue SMS`);

        for (const sms of overdueSMS) {
            const party = sms.party;

            console.log(`[Warning Scheduler] Checking SMS for ${party.party_name} (status: ${party.status}, sent: ${new Date(sms.sent_at).toLocaleTimeString()})`);

            // Skip if party is already seated or no-show
            if (party.status === 'seated' || party.status === 'no_show') {
                console.log(`[Warning Scheduler] Skipping ${party.party_name} - already ${party.status}`);
                continue;
            }

            // Determine warning type
            let warningType = null;
            if (sms.message_type === 'confirmation') {
                warningType = 'warning_no_response';
            } else if (sms.message_type === 'table_ready') {
                warningType = 'warning_not_seated';
            }

            if (!warningType) continue;

            // No "no response" warning if the guest has replied to this text or a later one
            if (warningType === 'warning_no_response') {
                const reply = await prisma.sMSLog.findFirst({
                    where: {
                        party_id: party.id,
                        customer_reply: { not: null },
                        sent_at: { gte: sms.sent_at }
                    }
                });
                if (reply) continue;
            }

            // Check if warning already logged for this specific SMS
            const existingWarning = await prisma.sMSLog.findFirst({
                where: {
                    party_id: party.id,
                    message_type: warningType,
                    // Only check warnings created after this SMS was sent
                    sent_at: {
                        gte: sms.sent_at
                    }
                }
            });

            if (!existingWarning) {
                // Log warning
                await prisma.sMSLog.create({
                    data: {
                        party_id: party.id,
                        message_type: warningType,
                        delivery_status: 'logged',
                    }
                });

                console.log(`[Warning Scheduler] ✅ Logged ${warningType} for ${party.party_name}`);
            } else {
                console.log(`[Warning Scheduler] Warning already exists for ${party.party_name}`);
            }
        }
    } catch (error) {
        console.error('[Warning Scheduler] Error:', error);
    }
};

// Start the scheduler
const startScheduler = () => {
    console.log(`[Warning Scheduler] Started. Checking for overdue responses every minute (threshold: ${WARNING_THRESHOLD_MINUTES} min).`);

    // Run immediately on start
    checkForWarnings();

    // Then run every minute
    setInterval(checkForWarnings, 60 * 1000);
};

module.exports = { startScheduler };
