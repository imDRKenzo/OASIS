import * as bcrypt from 'bcrypt';
import { PrismaClient, UserRole } from '@prisma/client';

const prisma = new PrismaClient();

const ADMIN_USER = {
  id: 'user-1',
  name: 'Johanna F. Tulauan',
  username: 'admin',
  password: 'admin123',
  office: 'DICT Nueva Vizcaya',
  dateEmployed: new Date('2019-06-15T00:00:00.000Z'),
}

async function main() {
  await prisma.$transaction([
    prisma.notificationRead.deleteMany(),
    prisma.notification.deleteMany(),
    prisma.itemPhoto.deleteMany(),
    prisma.deployment.deleteMany(),
    prisma.itemAccountabilityHistory.deleteMany(),
    prisma.item.deleteMany(),
    prisma.accountablePerson.deleteMany(),
    prisma.userSession.deleteMany(),
    prisma.auditLog.deleteMany(),
    prisma.user.deleteMany(),
    prisma.classification.deleteMany(),
  ])

  const password = await bcrypt.hash(ADMIN_USER.password, 10)

  await prisma.user.create({
    data: {
      id: ADMIN_USER.id,
      name: ADMIN_USER.name,
      username: ADMIN_USER.username,
      password,
      role: UserRole.ADMIN,
      office: ADMIN_USER.office,
      dateEmployed: ADMIN_USER.dateEmployed,
      dateResigned: null,
      isActive: true,
    },
  })

  console.log(
    `Seed completed. Created 1 admin user: ${ADMIN_USER.name} (${ADMIN_USER.username}).`,
  )
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
