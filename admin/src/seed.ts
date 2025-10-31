import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcrypt';
const prisma = new PrismaClient();

async function main() {
  const password = await bcrypt.hash(process.env.ADMIN_PASSWORD || 'admin123', 10);
  await prisma.user.upsert({
    where: { email: process.env.ADMIN_EMAIL || 'admin@example.com' },
    update: {},
    create: {
      email: process.env.ADMIN_EMAIL || 'admin@example.com',
      name: 'Default Admin',
      role: 'owner',
      password,
    },
  });
  console.log('Default admin user seeded.');
}
main().catch(e => { console.error(e); process.exit(1); }).finally(() => prisma.$disconnect());
