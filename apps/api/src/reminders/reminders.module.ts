import { Module } from '@nestjs/common';
import { EmailModule } from '../email/email.module';
import { PrismaModule } from '../prisma/prisma.module';
import { RemindersService } from './reminders.service';

@Module({
  imports: [EmailModule, PrismaModule],
  providers: [RemindersService],
})
export class RemindersModule {}
