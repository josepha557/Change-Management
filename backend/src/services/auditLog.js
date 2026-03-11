const { AuditLog } = require('../models');

async function logAction({ changeRequestId, actorId, actionType, details }) {
  return AuditLog.create({
    changeRequestId,
    actorId,
    actionType,
    details,
  });
}

module.exports = { logAction };
