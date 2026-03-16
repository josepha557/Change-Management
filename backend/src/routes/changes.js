const express = require('express');
const { Op } = require('sequelize');
const { sequelize, ChangeRequest, RiskEvaluation, SystemRegistry, User, AuditLog } = require('../models');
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
        { model: RiskEvaluation, as: 'evaluations', separate: true, limit: 1, order: [['createdAt', 'DESC']] },
      ],
      order: [['createdAt', 'DESC']],
    });
    res.json(changes);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Get all unique tags (must be before /:id to avoid route conflict)
router.get('/meta/tags', authenticate, async (req, res) => {
  try {
    const results = await sequelize.query(
      `SELECT DISTINCT jsonb_array_elements_text(tags) AS tag FROM "ChangeRequests" WHERE tags IS NOT NULL AND tags != '[]'::jsonb ORDER BY tag`,
      { type: sequelize.QueryTypes.SELECT }
    );
    res.json(results.map(r => r.tag));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Bulk delete change requests (must be before /:id to avoid route conflict)
router.post('/bulk-delete', authenticate, async (req, res) => {
  try {
    const { ids } = req.body;
    if (!ids?.length) return res.status(400).json({ error: 'No IDs provided' });

    const where = { id: { [Op.in]: ids } };
    if (req.user.role !== 'admin') {
      where.requesterId = req.user.id;
    }

    const changes = await ChangeRequest.findAll({ where });
    if (changes.length === 0) return res.status(404).json({ error: 'No matching changes found' });

    const changeIds = changes.map(c => c.id);
    await RiskEvaluation.destroy({ where: { changeRequestId: { [Op.in]: changeIds } } });
    await AuditLog.destroy({ where: { changeRequestId: { [Op.in]: changeIds } } });
    await sequelize.models.ChangeRequestSystems.destroy({ where: { ChangeRequestId: { [Op.in]: changeIds } } });
    await ChangeRequest.destroy({ where: { id: { [Op.in]: changeIds } } });

    res.json({ message: `${changeIds.length} change(s) deleted`, deletedCount: changeIds.length });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Purge old changes (must be before /:id to avoid route conflict)
router.post('/purge', authenticate, async (req, res) => {
  try {
    if (req.user.role !== 'admin') {
      return res.status(403).json({ error: 'Only admins can purge changes' });
    }

    const { days } = req.body;
    if (!days || days < 1) return res.status(400).json({ error: 'Provide a valid number of days (minimum 1)' });

    const cutoff = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
    const purgeableStatuses = ['completed', 'rolled_back', 'rejected', 'cancelled'];

    const changes = await ChangeRequest.findAll({
      where: {
        status: { [Op.in]: purgeableStatuses },
        updatedAt: { [Op.lt]: cutoff },
      },
    });

    if (changes.length === 0) return res.json({ message: 'No changes to purge', purgedCount: 0 });

    const changeIds = changes.map(c => c.id);
    await RiskEvaluation.destroy({ where: { changeRequestId: { [Op.in]: changeIds } } });
    await AuditLog.destroy({ where: { changeRequestId: { [Op.in]: changeIds } } });
    await sequelize.models.ChangeRequestSystems.destroy({ where: { ChangeRequestId: { [Op.in]: changeIds } } });
    await ChangeRequest.destroy({ where: { id: { [Op.in]: changeIds } } });

    res.json({ message: `${changeIds.length} change(s) purged`, purgedCount: changeIds.length });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Get pending approvals queue (must be before /:id to avoid route conflict)
router.get('/pending-approvals', authenticate, async (req, res) => {
  try {
    const userRole = req.user.role;
    const userTeam = req.user.team;

    // Only approvers, cab_members, and admins can view the approval queue
    if (!['approver', 'cab_member', 'admin'].includes(userRole)) {
      return res.status(403).json({ error: 'Not authorized to view approval queue' });
    }

    const changes = await ChangeRequest.findAll({
      where: { status: 'pending_approval' },
      include: [
        { model: SystemRegistry, as: 'systems' },
        { model: User, as: 'requester', attributes: ['id', 'name', 'email', 'team'] },
        { model: RiskEvaluation, as: 'evaluations', separate: true, limit: 1, order: [['createdAt', 'DESC']] },
      ],
      order: [['createdAt', 'ASC']],
    });

    // Filter based on role:
    // - approver: can only see low/medium from their team
    // - cab_member/admin: can see everything
    const filtered = changes.filter((c) => {
      const latestEval = c.evaluations?.[0];
      const riskRating = latestEval?.riskRating;

      if (userRole === 'admin' || userRole === 'cab_member') return true;

      // Approvers see same-team low/medium changes
      if (userRole === 'approver') {
        return c.team === userTeam && ['low', 'medium'].includes(riskRating);
      }

      return false;
    });

    res.json(filtered);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Get changes pending CAB review (must be before /:id)
router.get('/pending-cab-review', authenticate, async (req, res) => {
  try {
    if (!['cab_member', 'admin'].includes(req.user.role)) {
      return res.status(403).json({ error: 'Not authorized' });
    }

    const changes = await ChangeRequest.findAll({
      where: { cabReviewRequired: true, cabReviewedAt: null },
      include: [
        { model: SystemRegistry, as: 'systems' },
        { model: User, as: 'requester', attributes: ['id', 'name', 'email', 'team'] },
        { model: User, as: 'approvedBy', attributes: ['id', 'name', 'email'] },
        { model: RiskEvaluation, as: 'evaluations', separate: true, limit: 1, order: [['createdAt', 'DESC']] },
      ],
      order: [['createdAt', 'ASC']],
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
        { model: User, as: 'approvedBy', attributes: ['id', 'name', 'email'] },
        { model: User, as: 'cabReviewedBy', attributes: ['id', 'name', 'email'] },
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
    const change = await ChangeRequest.findByPk(req.params.id, {
      include: [
        { model: RiskEvaluation, as: 'evaluations', limit: 1, order: [['createdAt', 'DESC']] },
      ],
    });
    if (!change) return res.status(404).json({ error: 'Change request not found' });
    if (change.status !== 'evaluated') {
      return res.status(400).json({ error: 'Change must be evaluated before submitting for approval' });
    }

    const isEmergency = req.body.isEmergency || false;

    if (isEmergency) {
      // Emergency changes are auto-approved but flagged for CAB review
      await change.update({
        status: 'approved',
        isEmergency: true,
        cabReviewRequired: true,
        approvalDate: new Date(),
        approvalComments: 'Auto-approved: Emergency change. Pending CAB review.',
      });

      await logAction({
        changeRequestId: change.id,
        actorId: req.user.id,
        actionType: 'emergency_approved',
        details: { autoApproved: true, cabReviewRequired: true },
      });

      res.json({ message: 'Emergency change auto-approved. Flagged for CAB review.', status: 'approved', isEmergency: true });
    } else {
      await change.update({ status: 'pending_approval' });

      await logAction({
        changeRequestId: change.id,
        actorId: req.user.id,
        actionType: 'submitted_for_approval',
        details: {},
      });

      res.json({ message: 'Change submitted for approval', status: 'pending_approval' });
    }
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Approve a change request
router.post('/:id/approve', authenticate, async (req, res) => {
  try {
    const change = await ChangeRequest.findByPk(req.params.id, {
      include: [
        { model: RiskEvaluation, as: 'evaluations', limit: 1, order: [['createdAt', 'DESC']] },
      ],
    });
    if (!change) return res.status(404).json({ error: 'Change request not found' });
    if (change.status !== 'pending_approval') {
      return res.status(400).json({ error: 'Change is not pending approval' });
    }

    const latestEval = change.evaluations?.[0];
    const riskRating = latestEval?.riskRating;
    const userRole = req.user.role;
    const userTeam = req.user.team;

    // Authorization based on risk level:
    // - low/medium: approver on same team, cab_member, or admin
    // - high: cab_member or admin only
    if (riskRating === 'high') {
      if (!['cab_member', 'admin'].includes(userRole)) {
        return res.status(403).json({ error: 'High-risk changes require CAB member or admin approval' });
      }
    } else {
      if (userRole === 'approver') {
        if (change.team !== userTeam) {
          return res.status(403).json({ error: 'You can only approve changes from your own team' });
        }
      } else if (!['cab_member', 'admin'].includes(userRole)) {
        return res.status(403).json({ error: 'Not authorized to approve changes' });
      }
    }

    // Prevent self-approval
    if (change.requesterId === req.user.id) {
      return res.status(403).json({ error: 'You cannot approve your own change request' });
    }

    await change.update({
      status: 'approved',
      approvedById: req.user.id,
      approvalDate: new Date(),
      approvalComments: req.body.comments || null,
    });

    await logAction({
      changeRequestId: change.id,
      actorId: req.user.id,
      actionType: 'approved',
      details: { riskRating, comments: req.body.comments || null },
    });

    res.json({ message: 'Change approved', status: 'approved' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Reject a change request
router.post('/:id/reject', authenticate, async (req, res) => {
  try {
    const change = await ChangeRequest.findByPk(req.params.id, {
      include: [
        { model: RiskEvaluation, as: 'evaluations', limit: 1, order: [['createdAt', 'DESC']] },
      ],
    });
    if (!change) return res.status(404).json({ error: 'Change request not found' });
    if (change.status !== 'pending_approval') {
      return res.status(400).json({ error: 'Change is not pending approval' });
    }

    const { reason } = req.body;
    if (!reason?.trim()) {
      return res.status(400).json({ error: 'A rejection reason is required' });
    }

    const latestEval = change.evaluations?.[0];
    const riskRating = latestEval?.riskRating;
    const userRole = req.user.role;
    const userTeam = req.user.team;

    // Same authorization rules as approve
    if (riskRating === 'high') {
      if (!['cab_member', 'admin'].includes(userRole)) {
        return res.status(403).json({ error: 'High-risk changes require CAB member or admin to reject' });
      }
    } else {
      if (userRole === 'approver') {
        if (change.team !== userTeam) {
          return res.status(403).json({ error: 'You can only reject changes from your own team' });
        }
      } else if (!['cab_member', 'admin'].includes(userRole)) {
        return res.status(403).json({ error: 'Not authorized to reject changes' });
      }
    }

    await change.update({
      status: 'rejected',
      rejectionReason: reason,
      approvedById: req.user.id,
      approvalDate: new Date(),
    });

    await logAction({
      changeRequestId: change.id,
      actorId: req.user.id,
      actionType: 'rejected',
      details: { riskRating, reason },
    });

    res.json({ message: 'Change rejected', status: 'rejected' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Resubmit a rejected change (back to draft)
router.post('/:id/resubmit', authenticate, async (req, res) => {
  try {
    const change = await ChangeRequest.findByPk(req.params.id);
    if (!change) return res.status(404).json({ error: 'Change request not found' });
    if (change.status !== 'rejected') {
      return res.status(400).json({ error: 'Only rejected changes can be resubmitted' });
    }
    if (change.requesterId !== req.user.id && req.user.role !== 'admin') {
      return res.status(403).json({ error: 'Only the requester can resubmit' });
    }

    await change.update({
      status: 'draft',
      approvedById: null,
      approvalDate: null,
      approvalComments: null,
      rejectionReason: null,
    });

    await logAction({
      changeRequestId: change.id,
      actorId: req.user.id,
      actionType: 'resubmitted',
      details: {},
    });

    res.json({ message: 'Change resubmitted as draft', status: 'draft' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Complete CAB review for emergency changes
router.post('/:id/cab-review', authenticate, async (req, res) => {
  try {
    if (!['cab_member', 'admin'].includes(req.user.role)) {
      return res.status(403).json({ error: 'Only CAB members or admins can complete CAB reviews' });
    }

    const change = await ChangeRequest.findByPk(req.params.id);
    if (!change) return res.status(404).json({ error: 'Change request not found' });
    if (!change.cabReviewRequired) {
      return res.status(400).json({ error: 'This change does not require CAB review' });
    }
    if (change.cabReviewedAt) {
      return res.status(400).json({ error: 'CAB review already completed' });
    }

    await change.update({
      cabReviewedAt: new Date(),
      cabReviewedById: req.user.id,
      cabReviewNotes: req.body.notes || null,
    });

    await logAction({
      changeRequestId: change.id,
      actorId: req.user.id,
      actionType: 'cab_reviewed',
      details: { notes: req.body.notes || null },
    });

    res.json({ message: 'CAB review completed', cabReviewedAt: change.cabReviewedAt });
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

// Delete a single change request
router.delete('/:id', authenticate, async (req, res) => {
  try {
    const change = await ChangeRequest.findByPk(req.params.id);
    if (!change) return res.status(404).json({ error: 'Change request not found' });
    if (change.requesterId !== req.user.id && req.user.role !== 'admin') {
      return res.status(403).json({ error: 'Not authorized to delete this change' });
    }

    // Remove related records first
    await RiskEvaluation.destroy({ where: { changeRequestId: change.id } });
    await AuditLog.destroy({ where: { changeRequestId: change.id } });
    await change.setSystems([]);
    await change.destroy();

    res.json({ message: 'Change request deleted' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
