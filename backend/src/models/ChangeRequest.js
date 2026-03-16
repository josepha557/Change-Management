const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const ChangeRequest = sequelize.define('ChangeRequest', {
  id: {
    type: DataTypes.UUID,
    defaultValue: DataTypes.UUIDV4,
    primaryKey: true,
  },
  title: {
    type: DataTypes.STRING,
    allowNull: false,
  },
  requesterId: {
    type: DataTypes.UUID,
    allowNull: false,
  },
  team: {
    type: DataTypes.STRING,
    allowNull: false,
  },
  changeType: {
    type: DataTypes.ENUM('infrastructure', 'software', 'security_testing'),
    allowNull: false,
  },
  systemsAffected: {
    type: DataTypes.ARRAY(DataTypes.UUID),
    defaultValue: [],
  },
  customSystems: {
    type: DataTypes.ARRAY(DataTypes.STRING),
    defaultValue: [],
  },
  justification: {
    type: DataTypes.TEXT,
    allowNull: false,
  },
  scheduledStart: {
    type: DataTypes.DATE,
    allowNull: false,
  },
  scheduledEnd: {
    type: DataTypes.DATE,
    allowNull: false,
  },
  estimatedImpactedUsers: {
    type: DataTypes.INTEGER,
    allowNull: false,
  },
  hasRollbackPlan: {
    type: DataTypes.BOOLEAN,
    defaultValue: false,
  },
  rollbackDescription: {
    type: DataTypes.TEXT,
  },
  tags: {
    type: DataTypes.JSONB,
    defaultValue: [],
  },
  status: {
    type: DataTypes.ENUM(
      'draft',
      'under_evaluation',
      'evaluated',
      'pending_approval',
      'approved',
      'in_progress',
      'completed',
      'rolled_back',
      'rejected',
      'cancelled'
    ),
    defaultValue: 'draft',
  },
  approvedById: {
    type: DataTypes.UUID,
    allowNull: true,
  },
  approvalDate: {
    type: DataTypes.DATE,
    allowNull: true,
  },
  approvalComments: {
    type: DataTypes.TEXT,
    allowNull: true,
  },
  rejectionReason: {
    type: DataTypes.TEXT,
    allowNull: true,
  },
  cabReviewRequired: {
    type: DataTypes.BOOLEAN,
    defaultValue: false,
  },
  cabReviewedAt: {
    type: DataTypes.DATE,
    allowNull: true,
  },
  cabReviewedById: {
    type: DataTypes.UUID,
    allowNull: true,
  },
  cabReviewNotes: {
    type: DataTypes.TEXT,
    allowNull: true,
  },
  isEmergency: {
    type: DataTypes.BOOLEAN,
    defaultValue: false,
  },
}, {
  timestamps: true,
});

module.exports = ChangeRequest;
