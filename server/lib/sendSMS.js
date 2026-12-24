const twilio = require('twilio');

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

module.exports = { sendSMS };
