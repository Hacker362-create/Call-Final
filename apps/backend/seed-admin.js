const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcrypt');
const prisma = new PrismaClient();

async function seed() {
    const username = 'AdminPhisael';
    const email = 'Phisael.anzenga@mpesafoundationacademy.ac.ke';
    const passwordHash = await bcrypt.hash('Mpesa123', 10);
    const tellyId = 'phisael' + Math.floor(1000 + Math.random() * 9000);

    const user = await prisma.user.upsert({
        where: { email },
        update: {
            isAdmin: true,
            passwordHash,
        },
        create: {
            username,
            email,
            tellyId,
            passwordHash,
            isAdmin: true
        }
    });

    console.log('Admin user created / updated:', user.email);
}

seed().catch(console.error).finally(() => prisma.$disconnect());
