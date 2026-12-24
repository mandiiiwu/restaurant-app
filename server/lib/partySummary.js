const { isConfirmed } = require('./replies');

// Replaces a party's texts (sms_logs, newest first) with the badges the list shows.
const summarizeParty = ({ sms_logs, ...party }) => {
    const latest = (type) => sms_logs.find((log) => log.message_type === type);
    const text = latest('confirmation') || latest('greeting');

    return {
        ...party,
        has_warning: sms_logs.some((log) => log.message_type.startsWith('warning')),
        reply_status: text?.message_type === 'confirmation' && isConfirmed(text.customer_reply) ? 'confirmed'
            : text?.customer_reply ? 'replied' : null,
    };
};

const withTexts = {
    sms_logs: {
        select: { message_type: true, customer_reply: true },
        orderBy: { sent_at: 'desc' },
    },
};

module.exports = { summarizeParty, withTexts };
