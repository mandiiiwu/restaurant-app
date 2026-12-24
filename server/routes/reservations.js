const express = require('express');
const router = express.Router();
const { PrismaClient } = require('@prisma/client');
const authenticate = require('../middleware/authenticate');

const prisma = new PrismaClient();

router.use(authenticate);

// Returns the cleaned-up fields, or null if a required one is missing or invalid.
const readReservation = (body) => {
    const { name, party_size, reserved_for, contact, notes } = body || {};
    const size = Number(party_size);
    const date = new Date(reserved_for);

    if (!name?.trim() || !Number.isInteger(size) || size < 1 || !reserved_for || isNaN(date)) return null;

    return {
        name: name.trim(),
        party_size: size,
        reserved_for: date,
        contact: contact?.trim() || null,
        notes: notes?.trim() || null,
    };
};

// GET all reservations, soonest first
router.get('/', async (req, res) => {
    try {
        res.json(await prisma.reservation.findMany({ orderBy: { reserved_for: 'asc' } }));
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Failed to load reservations' });
    }
});

// CREATE reservation
router.post('/', async (req, res) => {
    const data = readReservation(req.body);
    if (!data) return res.status(400).json({ error: 'Name, party size, date and time are required' });

    try {
        res.status(201).json(await prisma.reservation.create({ data }));
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Failed to save reservation' });
    }
});

// UPDATE reservation
router.put('/:id', async (req, res) => {
    const data = readReservation(req.body);
    if (!data) return res.status(400).json({ error: 'Name, party size, date and time are required' });

    try {
        res.json(await prisma.reservation.update({ where: { id: req.params.id }, data }));
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Failed to save reservation' });
    }
});

// DELETE reservation
router.delete('/:id', async (req, res) => {
    try {
        await prisma.reservation.delete({ where: { id: req.params.id } });
        res.json({ success: true });
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Failed to delete reservation' });
    }
});

module.exports = router;
