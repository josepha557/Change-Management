const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const SystemRegistry = sequelize.define('SystemRegistry', {
  id: {
    type: DataTypes.UUID,
    defaultValue: DataTypes.UUIDV4,
    primaryKey: true,
  },
  name: {
    type: DataTypes.STRING,
    allowNull: false,
    unique: true,
  },
  description: {
    type: DataTypes.TEXT,
  },
  criticality: {
    type: DataTypes.ENUM('critical', 'high', 'standard'),
    allowNull: false,
    defaultValue: 'standard',
  },
  userCount: {
    type: DataTypes.INTEGER,
    defaultValue: 0,
  },
  dependencies: {
    type: DataTypes.ARRAY(DataTypes.STRING),
    defaultValue: [],
  },
  category: {
    type: DataTypes.ENUM('infrastructure', 'software', 'security_testing'),
    allowNull: false,
  },
}, {
  timestamps: true,
});

module.exports = SystemRegistry;
