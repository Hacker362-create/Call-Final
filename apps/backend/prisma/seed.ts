import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcrypt';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Starting Telly database seeding...');

  // Clear existing data (in reverse order of dependencies)
  console.log('🧹 Clearing existing data...');
  await prisma.report.deleteMany();
  await prisma.supportTicket.deleteMany();
  await prisma.transaction.deleteMany();
  await prisma.systemConfig.deleteMany();
  await prisma.networkNode.deleteMany();
  await prisma.subscription.deleteMany();
  await prisma.callLog.deleteMany();
  await prisma.contact.deleteMany();
  await prisma.user.deleteMany();

  // Create users
  console.log('👥 Creating users...');
  
  // Admin users
  const adminPasswordHash = await bcrypt.hash('TellyAdmin123!', 10);
  const admin1 = await prisma.user.create({
    data: {
      username: 'admin',
      email: 'admin@telly.com',
      tellyId: 'admin0001',
      passwordHash: adminPasswordHash,
      isAdmin: true,
      isVerified: true,
      isPremium: true,
      status: 'ACTIVE',
      freeMinutesRemaining: 9999,
    }
  });

  const admin2 = await prisma.user.create({
    data: {
      username: 'superadmin',
      email: 'superadmin@telly.com',
      tellyId: 'superadm0002',
      passwordHash: adminPasswordHash,
      isAdmin: true,
      isVerified: true,
      isPremium: true,
      status: 'ACTIVE',
      freeMinutesRemaining: 9999,
    }
  });

  // Regular users
  const userPasswordHash = await bcrypt.hash('password123', 10);
  
  const users = await Promise.all([
    prisma.user.create({
      data: {
        username: 'john_doe',
        email: 'john@example.com',
        tellyId: 'johndoe1234',
        passwordHash: userPasswordHash,
        isAdmin: false,
        isVerified: true,
        isPremium: true,
        status: 'ACTIVE',
        freeMinutesRemaining: 120,
      }
    }),
    prisma.user.create({
      data: {
        username: 'jane_smith',
        email: 'jane@example.com',
        tellyId: 'janesmit5678',
        passwordHash: userPasswordHash,
        isAdmin: false,
        isVerified: true,
        isPremium: false,
        status: 'ACTIVE',
        freeMinutesRemaining: 8,
      }
    }),
    prisma.user.create({
      data: {
        username: 'mike_wilson',
        email: 'mike@example.com',
        tellyId: 'mikewils9012',
        passwordHash: userPasswordHash,
        isAdmin: false,
        isVerified: false,
        isPremium: false,
        status: 'ACTIVE',
        freeMinutesRemaining: 15,
      }
    }),
    prisma.user.create({
      data: {
        username: 'sarah_connor',
        email: 'sarah@example.com',
        tellyId: 'sarahcon3456',
        passwordHash: userPasswordHash,
        isAdmin: false,
        isVerified: true,
        isPremium: true,
        status: 'ACTIVE',
        freeMinutesRemaining: 45,
      }
    }),
    prisma.user.create({
      data: {
        username: 'alex_murphy',
        email: 'alex@example.com',
        tellyId: 'alexmurp7890',
        passwordHash: userPasswordHash,
        isAdmin: false,
        isVerified: true,
        isPremium: false,
        status: 'SUSPENDED',
        freeMinutesRemaining: 0,
      }
    }),
    prisma.user.create({
      data: {
        username: 'emily_chen',
        email: 'emily@example.com',
        tellyId: 'emilyche2345',
        passwordHash: userPasswordHash,
        isAdmin: false,
        isVerified: true,
        isPremium: true,
        status: 'ACTIVE',
        freeMinutesRemaining: 60,
      }
    }),
    prisma.user.create({
      data: {
        username: 'david_kim',
        email: 'david@example.com',
        tellyId: 'davidkim6789',
        passwordHash: userPasswordHash,
        isAdmin: false,
        isVerified: false,
        isPremium: false,
        status: 'ACTIVE',
        freeMinutesRemaining: 15,
      }
    }),
    prisma.user.create({
      data: {
        username: 'lisa_wang',
        email: 'lisa@example.com',
        tellyId: 'lisawang0123',
        passwordHash: userPasswordHash,
        isAdmin: false,
        isVerified: true,
        isPremium: false,
        status: 'ACTIVE',
        freeMinutesRemaining: 5,
      }
    }),
  ]);

  console.log(`✅ Created ${users.length + 2} users`);

  // Create contacts
  console.log('📇 Creating contacts...');
  await prisma.contact.create({
    data: {
      userId: users[0].id, // john
      contactId: users[1].id, // jane
    }
  });
  await prisma.contact.create({
    data: {
      userId: users[1].id, // jane
      contactId: users[0].id, // john
    }
  });
  await prisma.contact.create({
    data: {
      userId: users[0].id, // john
      contactId: users[2].id, // mike
    }
  });
  await prisma.contact.create({
    data: {
      userId: users[3].id, // sarah
      contactId: users[0].id, // john
    }
  });
  await prisma.contact.create({
    data: {
      userId: users[4].id, // emily
      contactId: users[1].id, // jane
    }
  });

  // Create subscriptions
  console.log('💳 Creating subscriptions...');
  const now = new Date();
  const oneMonthLater = new Date(now);
  oneMonthLater.setMonth(oneMonthLater.getMonth() + 1);
  const oneWeekLater = new Date(now);
  oneWeekLater.setDate(oneWeekLater.getDate() + 7);
  const oneDayLater = new Date(now);
  oneDayLater.setDate(oneDayLater.getDate() + 1);
  const yesterday = new Date(now);
  yesterday.setDate(yesterday.getDate() - 1);

  await Promise.all([
    prisma.subscription.create({
      data: {
        userId: users[0].id,
        planName: 'Unlimited Monthly',
        planType: 'monthly',
        price: 1000,
        status: 'ACTIVE',
        expiresAt: oneMonthLater,
      }
    }),
    prisma.subscription.create({
      data: {
        userId: users[3].id,
        planName: 'Unlimited Monthly',
        planType: 'monthly',
        price: 1000,
        status: 'ACTIVE',
        expiresAt: oneMonthLater,
      }
    }),
    prisma.subscription.create({
      data: {
        userId: users[4].id,
        planName: 'Unlimited Monthly',
        planType: 'monthly',
        price: 1000,
        status: 'ACTIVE',
        expiresAt: oneMonthLater,
      }
    }),
    prisma.subscription.create({
      data: {
        userId: users[1].id,
        planName: 'Daily Bundle',
        planType: 'daily',
        price: 30,
        status: 'ACTIVE',
        expiresAt: oneDayLater,
      }
    }),
    prisma.subscription.create({
      data: {
        userId: users[6].id,
        planName: 'Weekly Package',
        planType: 'weekly',
        price: 150,
        status: 'EXPIRED',
        expiresAt: yesterday,
      }
    }),
  ]);

  // Create call logs
  console.log('📞 Creating call logs...');
  const callLogs = [];
  for (let i = 0; i < 25; i++) {
    const duration = Math.floor(Math.random() * 1800) + 30; // 30s to 30min
    const daysAgo = Math.floor(Math.random() * 7);
    const createdAt = new Date(now);
    createdAt.setDate(createdAt.getDate() - daysAgo);
    
    const routePaths = ['p2p', 'p2p', 'p2p', 'turn', 'sfu'] as const;
    const routePath = routePaths[Math.floor(Math.random() * routePaths.length)];
    
    callLogs.push(
      prisma.callLog.create({
        data: {
          callerId: users[i % users.length].id,
          receiverId: users[(i + 1) % users.length].id,
          durationSeconds: duration,
          dataUsedMegabytes: parseFloat(((duration / 60) * 0.15).toFixed(3)),
          routePath,
          jitterAvg: Math.random() * 0.05,
          packetLoss: Math.random() * 0.1,
          createdAt,
        }
      })
    );
  }
  await Promise.all(callLogs);
  console.log(`✅ Created ${callLogs.length} call logs`);

  // Create reports
  console.log('🚨 Creating reports...');
  await Promise.all([
    prisma.report.create({
      data: {
        reporterId: users[1].id,
        reportedUserId: users[5].id,
        reason: 'Spamming connection requests',
        status: 'UNDER_REVIEW',
      }
    }),
    prisma.report.create({
      data: {
        reporterId: users[2].id,
        reportedUserId: users[4].id,
        reason: 'Abusive language during call',
        status: 'RESOLVED',
        resolution: 'User was suspended for 7 days',
      }
    }),
    prisma.report.create({
      data: {
        reportedUserId: users[7].id,
        reason: 'Suspicious activity detected',
        status: 'PENDING',
      }
    }),
  ]);

  // Create support tickets
  console.log('🎫 Creating support tickets...');
  await Promise.all([
    prisma.supportTicket.create({
      data: {
        userId: users[0].id,
        issue: 'Cannot hear caller during P2P calls',
        priority: 'HIGH',
        status: 'OPEN',
      }
    }),
    prisma.supportTicket.create({
      data: {
        userId: users[1].id,
        issue: 'Subscription not activating after payment',
        priority: 'HIGH',
        status: 'IN_PROGRESS',
      }
    }),
    prisma.supportTicket.create({
      data: {
        userId: users[3].id,
        issue: 'How to change my Telly ID?',
        priority: 'LOW',
        status: 'RESOLVED',
        response: 'Telly IDs are permanent and cannot be changed for security reasons.',
      }
    }),
    prisma.supportTicket.create({
      data: {
        issue: 'App crashes on startup (Android)',
        priority: 'MEDIUM',
        status: 'OPEN',
      }
    }),
  ]);

  // Create system configuration
  console.log('⚙️ Creating system configuration...');
  await Promise.all([
    prisma.systemConfig.create({
      data: {
        key: 'maintenance_mode',
        value: 'false',
        description: 'Enable/disable maintenance mode',
        isPublic: false,
      }
    }),
    prisma.systemConfig.create({
      data: {
        key: 'max_call_duration',
        value: '7200',
        description: 'Maximum call duration in seconds (2 hours)',
        isPublic: false,
      }
    }),
    prisma.systemConfig.create({
      data: {
        key: 'default_turn_server',
        value: 'turn:api.telly.com:3478',
        description: 'Default TURN server for call relay',
        isPublic: false,
      }
    }),
    prisma.systemConfig.create({
      data: {
        key: 'allow_signups',
        value: 'true',
        description: 'Allow new user registrations',
        isPublic: true,
      }
    }),
    prisma.systemConfig.create({
      data: {
        key: 'free_minutes_limit',
        value: '15',
        description: 'Free minutes allocated to new users',
        isPublic: true,
      }
    }),
    prisma.systemConfig.create({
      data: {
        key: 'opus_bitrate',
        value: '12000',
        description: 'Opus codec bitrate in bps',
        isPublic: false,
      }
    }),
  ]);

  // Create network nodes
  console.log('🌐 Creating network nodes...');
  await Promise.all([
    prisma.networkNode.create({
      data: {
        name: 'Nairobi TURN-1',
        region: 'East Africa (Nairobi)',
        type: 'TURN',
        address: 'nairobi-turn-1.telly.com',
        port: 3478,
        health: 99.9,
        latency: 24,
        status: 'ONLINE',
        isPrimary: true,
      }
    }),
    prisma.networkNode.create({
      data: {
        name: 'Cape Town TURN-1',
        region: 'South Africa (Cape Town)',
        type: 'TURN',
        address: 'capetown-turn-1.telly.com',
        port: 3478,
        health: 98.5,
        latency: 85,
        status: 'DEGRADED',
        isPrimary: false,
      }
    }),
    prisma.networkNode.create({
      data: {
        name: 'Global SFU-1',
        region: 'Global',
        type: 'SFU',
        address: 'global-sfu-1.telly.com',
        port: 8443,
        health: 100,
        latency: 120,
        status: 'ONLINE',
        isPrimary: false,
      }
    }),
    prisma.networkNode.create({
      data: {
        name: 'London STUN-1',
        region: 'Europe (London)',
        type: 'STUN',
        address: 'london-stun-1.telly.com',
        port: 5349,
        health: 99.8,
        latency: 150,
        status: 'ONLINE',
        isPrimary: false,
      }
    }),
  ]);

  // Create sample transactions
  console.log('💰 Creating transactions...');
  await Promise.all([
    prisma.transaction.create({
      data: {
        userId: users[0].id,
        amount: 1000,
        planName: 'Unlimited Monthly',
        status: 'COMPLETED',
        gateway: 'mpesa',
        reference: 'MPESA-TXN-' + Date.now(),
      }
    }),
    prisma.transaction.create({
      data: {
        userId: users[1].id,
        amount: 30,
        planName: 'Daily Bundle',
        status: 'COMPLETED',
        gateway: 'mpesa',
        reference: 'MPESA-TXN-' + (Date.now() - 1000),
      }
    }),
    prisma.transaction.create({
      data: {
        userId: users[6].id,
        amount: 150,
        planName: 'Weekly Package',
        status: 'FAILED',
        gateway: 'mpesa',
        reference: 'MPESA-TXN-' + (Date.now() - 2000),
      }
    }),
  ]);

  console.log('✅ Database seeding completed successfully!');
  console.log('');
  console.log('📋 Default Admin Credentials:');
  console.log('   Username: admin');
  console.log('   Password: TellyAdmin123!');
  console.log('');
  console.log('📋 Default User Credentials (for testing):');
  console.log('   Username: john_doe');
  console.log('   Password: password123');
}

main()
  .catch((e) => {
    console.error('❌ Seeding failed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });