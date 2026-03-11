require('dotenv').config({ path: require('path').join(__dirname, '../../.env') });
const { sequelize, User, SystemRegistry } = require('../models');

async function seed() {
  try {
    await sequelize.sync({ force: true });
    console.log('Database synced.');

    // Create default users
    const admin = await User.create({
      name: 'Admin User',
      email: 'admin@company.com',
      password: 'admin123',
      team: 'IT Management',
      role: 'admin',
    });

    await User.create({
      name: 'John Engineer',
      email: 'john@company.com',
      password: 'password123',
      team: 'Infrastructure',
      role: 'requester',
    });

    await User.create({
      name: 'Sarah Manager',
      email: 'sarah@company.com',
      password: 'password123',
      team: 'IT Management',
      role: 'approver',
    });

    await User.create({
      name: 'Mike CAB Lead',
      email: 'mike@company.com',
      password: 'password123',
      team: 'IT Management',
      role: 'cab_member',
    });

    console.log('Users created.');

    // Seed system registry
    const systems = [
      {
        name: 'Active Directory',
        description: 'Core identity and authentication service for all users',
        criticality: 'critical',
        userCount: 500,
        dependencies: ['DNS', 'Domain Controllers'],
        category: 'infrastructure',
      },
      {
        name: 'Core Database Server',
        description: 'Primary PostgreSQL database cluster hosting production data',
        criticality: 'critical',
        userCount: 300,
        dependencies: ['Storage Array', 'Network Backbone'],
        category: 'infrastructure',
      },
      {
        name: 'Email Server (Exchange)',
        description: 'Corporate email and calendar system',
        criticality: 'high',
        userCount: 500,
        dependencies: ['Active Directory', 'DNS'],
        category: 'infrastructure',
      },
      {
        name: 'Network Backbone',
        description: 'Core network switches and routers',
        criticality: 'critical',
        userCount: 500,
        dependencies: [],
        category: 'infrastructure',
      },
      {
        name: 'VPN Gateway',
        description: 'Remote access VPN for employees',
        criticality: 'high',
        userCount: 200,
        dependencies: ['Network Backbone', 'Active Directory'],
        category: 'infrastructure',
      },
      {
        name: 'Web Application (Production)',
        description: 'Customer-facing web application',
        criticality: 'critical',
        userCount: 5000,
        dependencies: ['Core Database Server', 'Load Balancer', 'CDN'],
        category: 'software',
      },
      {
        name: 'Internal HR Portal',
        description: 'Employee self-service HR application',
        criticality: 'standard',
        userCount: 200,
        dependencies: ['Active Directory', 'Core Database Server'],
        category: 'software',
      },
      {
        name: 'CI/CD Pipeline',
        description: 'Jenkins-based build and deployment pipeline',
        criticality: 'high',
        userCount: 20,
        dependencies: ['Git Server', 'Container Registry'],
        category: 'software',
      },
      {
        name: 'Monitoring Stack',
        description: 'Prometheus, Grafana, and alerting infrastructure',
        criticality: 'high',
        userCount: 15,
        dependencies: ['Network Backbone'],
        category: 'infrastructure',
      },
      {
        name: 'File Server',
        description: 'Shared network file storage',
        criticality: 'standard',
        userCount: 300,
        dependencies: ['Active Directory', 'Storage Array'],
        category: 'infrastructure',
      },
      {
        name: 'DNS Servers',
        description: 'Internal and external DNS resolution',
        criticality: 'critical',
        userCount: 500,
        dependencies: ['Network Backbone'],
        category: 'infrastructure',
      },
      {
        name: 'Backup System',
        description: 'Veeam backup infrastructure',
        criticality: 'high',
        userCount: 0,
        dependencies: ['Storage Array', 'Network Backbone'],
        category: 'infrastructure',
      },
    ];

    await SystemRegistry.bulkCreate(systems);
    console.log('System registry seeded.');

    console.log('\nSeed complete! Default accounts:');
    console.log('  Admin:     admin@company.com / admin123');
    console.log('  Requester: john@company.com / password123');
    console.log('  Approver:  sarah@company.com / password123');
    console.log('  CAB:       mike@company.com / password123');

    process.exit(0);
  } catch (err) {
    console.error('Seed error:', err);
    process.exit(1);
  }
}

seed();
