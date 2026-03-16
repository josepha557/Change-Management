const sequelize = require('../config/database');
const User = require('./User');
const ChangeRequest = require('./ChangeRequest');
const RiskEvaluation = require('./RiskEvaluation');
const SystemRegistry = require('./SystemRegistry');
const AuditLog = require('./AuditLog');

// Associations
User.hasMany(ChangeRequest, { foreignKey: 'requesterId', as: 'changeRequests' });
ChangeRequest.belongsTo(User, { foreignKey: 'requesterId', as: 'requester' });

ChangeRequest.belongsTo(User, { foreignKey: 'approvedById', as: 'approvedBy' });
ChangeRequest.belongsTo(User, { foreignKey: 'cabReviewedById', as: 'cabReviewedBy' });

ChangeRequest.hasMany(RiskEvaluation, { foreignKey: 'changeRequestId', as: 'evaluations' });
RiskEvaluation.belongsTo(ChangeRequest, { foreignKey: 'changeRequestId' });

ChangeRequest.hasMany(AuditLog, { foreignKey: 'changeRequestId', as: 'auditLogs' });
AuditLog.belongsTo(ChangeRequest, { foreignKey: 'changeRequestId' });

User.hasMany(AuditLog, { foreignKey: 'actorId', as: 'auditActions' });
AuditLog.belongsTo(User, { foreignKey: 'actorId', as: 'actor' });

// Many-to-many: ChangeRequest <-> SystemRegistry
const ChangeRequestSystems = sequelize.define('ChangeRequestSystems', {}, { timestamps: false });
ChangeRequest.belongsToMany(SystemRegistry, { through: ChangeRequestSystems, as: 'systems' });
SystemRegistry.belongsToMany(ChangeRequest, { through: ChangeRequestSystems, as: 'changeRequests' });

module.exports = {
  sequelize,
  User,
  ChangeRequest,
  RiskEvaluation,
  SystemRegistry,
  AuditLog,
  ChangeRequestSystems,
};
