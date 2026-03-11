const express = require('express');
const { SystemRegistry } = require('../models');
const { authenticate, requireRole } = require('../middleware/auth');

const router = express.Router();

router.get('/', authenticate, async (req, res) => {
  try {
    const systems = await SystemRegistry.findAll({ order: [['name', 'ASC']] });
    res.json(systems);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/:id', authenticate, async (req, res) => {
  try {
    const system = await SystemRegistry.findByPk(req.params.id);
    if (!system) return res.status(404).json({ error: 'System not found' });
    res.json(system);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/', authenticate, requireRole('admin'), async (req, res) => {
  try {
    const system = await SystemRegistry.create(req.body);
    res.status(201).json(system);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

router.put('/:id', authenticate, requireRole('admin'), async (req, res) => {
  try {
    const system = await SystemRegistry.findByPk(req.params.id);
    if (!system) return res.status(404).json({ error: 'System not found' });
    await system.update(req.body);
    res.json(system);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

router.delete('/:id', authenticate, requireRole('admin'), async (req, res) => {
  try {
    const system = await SystemRegistry.findByPk(req.params.id);
    if (!system) return res.status(404).json({ error: 'System not found' });
    await system.destroy();
    res.json({ message: 'System deleted' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
