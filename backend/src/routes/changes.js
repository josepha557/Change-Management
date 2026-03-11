const express = require('express');
const { ChangeRequest, RiskEvaluation, SystemRegistry, User } = require('../models');
const { authenticate } = require('../middleware/auth');
const { logAction } = require('../services/auditLog');
const { performInitialEvaluation, performFollowUpEvaluation } = require('../services/aiEvaluation');

const router = express.Router();

// Create a new change request
router.post('/', authenticate, async (req, res) => {
  try {
    const change = await ChangeRequest.create({
      ...req.body,
      requesterId: req.user.id,
      team: req.body.team || req.user.team,
      status: 'draft',
    });

    // Link selected systems
    if (req.body.systemsAffected?.length) {
      await change.setSystems(req.body.systemsAffected);
    }

    await logAction({
      changeRequestId: change.id,
      actorId: req.user.id,
      actionType: 'change_created',
      details: { title: change.title },
    });

    const full = await ChangeRequest.findByPk(change.id, {
      include: [
        { model: SystemRegistry, as: 'systems' },
        { model: User, as: 'requester', attributes: ['id', 'name', 'email', 'team'] },
      ],
    });

    res.status(201).json(full);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// Get all change requests
router.get('/', authenticate, async (req, res) => {
  try {
    const where = {};
    if (req.query.status) where.status = req.query.status;
    if (req.query.requesterId) where.requesterId = req.query.requesterId;

    const changes = await ChangeRequest.findAll({
      where,
      include: [
        { model: SystemRegistry, as: 'systems' },
        { model: User, as: 'requester', attributes: ['id', 'name', 'email', 'team'] },
        { model: RiskEvaluation, as: 'evaluations', limit: 1, order: [['createdAt', 'DESC']] },
      ],
      order: [['createdAt', 'DESC']],
    });
    res.json(changes);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Get a single change request
router.get('/:id', authenticate, async (req, res) => {
  try {
    const change = await ChangeRequest.findByPk(req.params.id, {
      include: [
        { model: SystemRegistry, as: 'systems' },
        { model: User, as: 'requester', attributes: ['id', 'name', 'email', 'team'] },
        { model: RiskEvaluation, as: 'evaluations', order: [['createdAt', 'DESC']] },
      ],
    });
    if (!change) return res.status(404).json({ error: 'Change request not found' });
    res.json(change);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Update a change request (revise & resubmit)
router.put('/:id', authenticate, async (req, res) => {
  try {
    const change = await ChangeRequest.findByPk(req.params.id);
    if (!change) return res.status(404).json({ error: 'Change request not found' });
    if (change.requesterId !== req.user.id && req.user.role !== 'admin') {
      return res.status(403).json({ error: 'Not authorized to edit this change' });
    }
    if (!['draft', 'evaluated'].includes(change.status)) {
      return res.status(400).json({ error: 'Change can only be edited in draft or evaluated status' });
    }

    await change.update(req.body);

    if (req.body.systemsAffected?.length) {
      await change.setSystems(req.body.systemsAffected);
    }

    // Reset to draft if it was evaluated (revise & resubmit)
    if (change.status === 'evaluated') {
      await change.update({ status: 'draft' });
    }

    await logAction({
      changeRequestId: change.id,
      actorId: req.user.id,
      actionType: 'change_updated',
      details: { updatedFields: Object.keys(req.body) },
    });

    const full = await ChangeRequest.findByPk(change.id, {
      include: [
        { model: SystemRegistry, as: 'systems' },
        { model: User, as: 'requester', attributes: ['id', 'name', 'email', 'team'] },
        { model: RiskEvaluation, as: 'evaluations', order: [['createdAt', 'DESC']] },
      ],
    });

    res.json(full);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// Trigger AI risk evaluation
router.post('/:id/evaluate', authenticate, async (req, res) => {
  try {
    const change = await ChangeRequest.findByPk(req.params.id, {
      include: [{ model: SystemRegistry, as: 'systems' }],
    });
    if (!change) return res.status(404).json({ error: 'Change request not found' });
    if (change.status === 'under_evaluation') {
      return res.status(409).json({ error: 'Evaluation already in progress' });
    }

    await change.update({ status: 'under_evaluation' });

    const evaluation = await performInitialEvaluation(change, change.systems);

    const riskEval = await RiskEvaluation.create({
      changeRequestId: change.id,
      riskRating: evaluation.riskRating,
      riskSummary: evaluation.riskSummary,
      approvalPathRecommendation: evaluation.approvalPathRecommendation,
      mitigationSteps: evaluation.mitigationSteps,
      windowRecommendation: evaluation.windowRecommendation,
      followUpQuestions: evaluation.followUpQuestions || [],
      evaluationComplete: !evaluation.needsFollowUp,
    });

    if (!evaluation.needsFollowUp) {
      await change.update({ status: 'evaluated' });
    }

    await logAction({
      changeRequestId: change.id,
      actorId: req.user.id,
      actionType: 'ai_evaluation',
      details: { riskRating: evaluation.riskRating, needsFollowUp: evaluation.needsFollowUp },
    });

    res.json(riskEval);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Submit follow-up question answers
router.post('/:id/followup', authenticate, async (req, res) => {
  try {
    const change = await ChangeRequest.findByPk(req.params.id, {
      include: [{ model: SystemRegistry, as: 'systems' }],
    });
    if (!change) return res.status(404).json({ error: 'Change request not found' });

    const latestEval = await RiskEvaluation.findOne({
      where: { changeRequestId: change.id },
      order: [['createdAt', 'DESC']],
    });
    if (!latestEval) return res.status(400).json({ error: 'No evaluation found' });

    const { answers } = req.body;
    const evaluation = await performFollowUpEvaluation(change, change.systems, latestEval, answers);

    const updatedEval = await RiskEvaluation.create({
      changeRequestId: change.id,
      riskRating: evaluation.riskRating,
      riskSummary: evaluation.riskSummary,
      approvalPathRecommendation: evaluation.approvalPathRecommendation,
      mitigationSteps: evaluation.mitigationSteps,
      windowRecommendation: evaluation.windowRecommendation,
      followUpQuestions: latestEval.followUpQuestions,
      followUpAnswers: answers.map((a, i) => ({
        question: latestEval.followUpQuestions[i],
        answer: a,
      })),
      evaluationComplete: true,
    });

    await change.update({ status: 'evaluated' });

    await logAction({
      changeRequestId: change.id,
      actorId: req.user.id,
      actionType: 'followup_answered',
      details: { riskRating: evaluation.riskRating },
    });

    res.json(updatedEval);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Submit for approval
router.post('/:id/submit', authenticate, async (req, res) => {
  try {
    const change = await ChangeRequest.findByPk(req.params.id);
    if (!change) return res.status(404).json({ error: 'Change request not found' });
    if (change.status !== 'evaluated') {
      return res.status(400).json({ error: 'Change must be evaluated before submitting for approval' });
    }

    await change.update({ status: 'pending_approval' });

    await logAction({
      changeRequestId: change.id,
      actorId: req.user.id,
      actionType: 'submitted_for_approval',
      details: {},
    });

    res.json({ message: 'Change submitted for approval', status: 'pending_approval' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Cancel a change request
router.post('/:id/cancel', authenticate, async (req, res) => {
  try {
    const change = await ChangeRequest.findByPk(req.params.id);
    if (!change) return res.status(404).json({ error: 'Change request not found' });
    if (change.requesterId !== req.user.id && req.user.role !== 'admin') {
      return res.status(403).json({ error: 'Not authorized' });
    }

    await change.update({ status: 'cancelled' });

    await logAction({
      changeRequestId: change.id,
      actorId: req.user.id,
      actionType: 'change_cancelled',
      details: {},
    });

    res.json({ message: 'Change request cancelled' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
