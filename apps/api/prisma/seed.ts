import 'dotenv/config';
import { PrismaClient, UserRole, AppointmentStatus } from '@prisma/client';
import * as bcrypt from 'bcrypt';

const prisma = new PrismaClient();

async function main() {
  const passwordHash = await bcrypt.hash('Admin123*', 10);

  const business = await prisma.business.upsert({
    where: { slug: 'demo' },
    update: {},
    create: {
      name: 'Business Demo',
      slug: 'demo',
      plan: 'starter',
      users: {
        create: {
          name: 'Demo Owner',
          email: 'admin@demo.com',
          passwordHash,
          role: UserRole.owner,
        },
      },
    },
  });

  const client = await prisma.client.upsert({
    where: { id: '00000000-0000-0000-0000-000000000101' },
    update: {},
    create: {
      id: '00000000-0000-0000-0000-000000000101',
      businessId: business.id,
      name: 'Carlos Perez',
      phone: '+57 300 123 4567',
      notes: 'Cliente demo',
    },
  });

  const barber = await prisma.barber.upsert({
    where: { id: '00000000-0000-0000-0000-000000000102' },
    update: {},
    create: {
      id: '00000000-0000-0000-0000-000000000102',
      businessId: business.id,
      name: 'Andres Barber',
      phone: '+57 301 555 1111',
    },
  });

  const service = await prisma.service.upsert({
    where: { id: '00000000-0000-0000-0000-000000000103' },
    update: {},
    create: {
      id: '00000000-0000-0000-0000-000000000103',
      businessId: business.id,
      name: 'Corte clasico',
      price: 30000,
      durationMinutes: 40,
    },
  });

  await prisma.appointment.upsert({
    where: { id: '00000000-0000-0000-0000-000000000104' },
    update: {},
    create: {
      id: '00000000-0000-0000-0000-000000000104',
      businessId: business.id,
      clientId: client.id,
      barberId: barber.id,
      serviceId: service.id,
      appointmentDate: new Date(),
      status: AppointmentStatus.completed,
      price: 30000,
      notes: 'Cita demo completada',
    },
  });
}

main()
  .then(async () => {
    await prisma.$disconnect();
  })
  .catch(async (error) => {
    console.error(error);
    await prisma.$disconnect();
    process.exit(1);
  });
