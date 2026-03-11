const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const RiskEvaluation = sequelize.define('RiskEvaluation', {
  id: {
    type: DataTypes.UUID,
    defaultValue: DataTypes.UUIDV4,
    primaryKey: true,
  },
  changeRequestId: {
    type: DataTypes.UUID,
    allowNull: false,
  },
  riskRating: {
    type: DataTypes.ENUM('low', 'medium', 'high'),
    allowNull: false,
  },
  riskSummary: {
    type: DataTypes.TEXT,
    allowNull: false,
  },
  approvalPathRecommendation: {
    type: DataTypes.STRING,
    allowNull: false,
  },
  mitigationSteps: {
    type: DataTypes.JSONB,
    defaultValue: [],
  },
  windowRecommendation: {
    type: DataTypes.TEXT,
  },
  followUpQuestions: {
    type: DataTypes.JSONB,
    defaultValue: [],
  },
  followUpAnswers: {
    type: DataTypes.JSONB,
    defaultValue: [],
  },
  evaluationComplete: {
    type: DataTypes.BOOLEAN,
    defaultValue: false,
  },
}, {
  timestamps: true,
});

module.exports = RiskEvaluation;
