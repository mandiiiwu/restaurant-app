const express = require('express');
const cors = require('cors');
const { PrismaClient } = require('@prisma/client');
const dotenv = require('dotenv');

dotenv.config();

const app = express();
const prisma = new PrismaClient();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true })); // For Twilio webhooks

const authRoutes = require('./routes/auth');
const partyRoutes = require('./routes/parties');
const smsRoutes = require('./routes/sms');
const reservationRoutes = require('./routes/reservations');
const webhookRoutes = require('./routes/webhooks');
const { startScheduler } = require('./jobs/smsScheduler');

app.use('/api/auth', authRoutes);
app.use('/api/parties', partyRoutes);
app.use('/api/sms', smsRoutes);
app.use('/api/reservations', reservationRoutes);
app.use('/api/webhooks', webhookRoutes);

// Basic health check
app.get('/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date() });
});

// Start server
app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
  // Start SMS auto-confirmation scheduler
  startScheduler();
});

// Handle shutdown
process.on('SIGINT', async () => {
  await prisma.$disconnect();
  process.exit(0);
});
