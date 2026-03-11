const express = require('express');
const { Op } = require('sequelize');
const { sequelize, ChangeRequest, RiskEvaluation, SystemRegistry, User } = require('../models');
const { authenticate } = require('../middleware/auth');

const router = express.Router();

router.get('/', authenticate, async (req, res) => {
  try {
    const activeStatuses = ['draft', 'under_evaluation', 'evaluated', 'pending_approval', 'approved', 'in_progress'];
    const completedStatuses = ['completed', 'rolled_back', 'rejected', 'cancelled'];

    const [activeChanges, recentHistory, totalThisMonth, riskBreakdown] = await Promise.all([
      ChangeRequest.findAll({
        where: { status: { [Op.in]: activeStatuses } },
        include: [
          { model: SystemRegistry, as: 'systems' },
          { model: User, as: 'requester', attributes: ['id', 'name', 'email', 'team'] },
          { model: RiskEvaluation, as: 'evaluations', limit: 1, order: [['createdAt', 'DESC']] },
        ],
        order: [['createdAt', 'DESC']],
      }),
      ChangeRequest.findAll({
        where: {
          status: { [Op.in]: completedStatuses },
          updatedAt: { [Op.gte]: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000) },
        },
        include: [
          { model: User, as: 'requester', attributes: ['id', 'name', 'email', 'team'] },
          { model: RiskEvaluation, as: 'evaluations', limit: 1, order: [['createdAt', 'DESC']] },
        ],
        order: [['updatedAt', 'DESC']],
        limit: 20,
      }),
      ChangeRequest.count({
        where: {
          createdAt: {
            [Op.gte]: new Date(new Date().getFullYear(), new Date().getMonth(), 1),
          },
        },
      }),
      // Get only the latest evaluation per change request this month
      sequelize.query(`
        SELECT r."riskRating"
        FROM "RiskEvaluations" r
        INNER JOIN (
          SELECT "changeRequestId", MAX("createdAt") AS max_created
          FROM "RiskEvaluations"
          WHERE "evaluationComplete" = true
            AND "createdAt" >= :monthStart
          GROUP BY "changeRequestId"
        ) latest ON r."changeRequestId" = latest."changeRequestId" AND r."createdAt" = latest.max_created
      `, {
        replacements: { monthStart: new Date(new Date().getFullYear(), new Date().getMonth(), 1) },
        type: sequelize.QueryTypes.SELECT,
      }),
    ]);

    const riskCounts = { low: 0, medium: 0, high: 0 };
    riskBreakdown.forEach(e => { riskCounts[e.riskRating]++; });

    const rolledBackCount = await ChangeRequest.count({
      where: {
        status: 'rolled_back',
        updatedAt: { [Op.gte]: new Date(new Date().getFullYear(), new Date().getMonth(), 1) },
      },
    });

    const completedCount = await ChangeRequest.count({
      where: {
        status: { [Op.in]: ['completed', 'rolled_back'] },
        updatedAt: { [Op.gte]: new Date(new Date().getFullYear(), new Date().getMonth(), 1) },
      },
    });

    res.json({
      activeChanges,
      recentHistory,
      stats: {
        totalThisMonth,
        riskBreakdown: riskCounts,
        rollbackRate: completedCount > 0 ? (rolledBackCount / completedCount * 100).toFixed(1) : 0,
      },
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
