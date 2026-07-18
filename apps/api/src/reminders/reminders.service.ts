import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Cron, CronExpression } from '@nestjs/schedule';
import { AppointmentStatus } from '@prisma/client';
import { randomBytes } from 'crypto';
import { EmailService } from '../email/email.service';
import { PrismaService } from '../prisma/prisma.service';

const MAX_REMINDER_HOURS = 720;

@Injectable()
export class RemindersService {
  private readonly logger = new Logger(RemindersService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly email: EmailService,
    private readonly config: ConfigService,
  ) {}

  @Cron(CronExpression.EVERY_5_MINUTES)
  async sendAppointmentReminders() {
    const now = new Date();
    const maxWindow = new Date(now.getTime() + MAX_REMINDER_HOURS * 60 * 60_000);
    const appointments = await this.prisma.appointment.findMany({
      where: {
        reminderSentAt: null,
        status: { in: [AppointmentStatus.pending, AppointmentStatus.confirmed] },
        appointmentDate: { gt: now, lte: maxWindow },
        business: { isActive: true, reminderHoursBefore: { gte: 1 } },
        client: { email: { not: null } },
      },
      include: {
        business: { select: { name: true, slug: true, reminderHoursBefore: true } },
        client: { select: { name: true, email: true } },
        barber: { select: { name: true } },
        service: { select: { name: true, durationMinutes: true } },
      },
      orderBy: { appointmentDate: 'asc' },
      take: 100,
    });

    for (const appointment of appointments) {
      const hoursUntilAppointment = (appointment.appointmentDate.getTime() - now.getTime()) / 60 / 60_000;
      if (hoursUntilAppointment > appointment.business.reminderHoursBefore) continue;

      const token = await this.ensureManageToken(appointment.id, appointment.publicManageToken);
      const sent = await this.email.sendBookingReminder({
        to: appointment.client.email,
        clientName: appointment.client.name,
        businessName: appointment.business.name,
        appointmentDate: appointment.appointmentDate,
        barberName: appointment.barber.name,
        serviceName: appointment.service.name,
        serviceDurationMinutes: appointment.service.durationMinutes,
        manageUrl: this.manageUrl(appointment.business.slug, token),
        confirmUrl: this.actionUrl(appointment.business.slug, token, 'confirmar'),
        cancelUrl: this.actionUrl(appointment.business.slug, token, 'cancelar'),
        hoursBefore: appointment.business.reminderHoursBefore,
      });

      if (!sent) continue;
      await this.prisma.appointment.updateMany({
        where: { id: appointment.id, reminderSentAt: null },
        data: { reminderSentAt: new Date() },
      });
      this.logger.log(`Recordatorio enviado para cita ${appointment.id}`);
    }
  }

  private async ensureManageToken(appointmentId: string, currentToken: string | null) {
    if (currentToken) return currentToken;
    const publicManageToken = randomBytes(24).toString('base64url');
    const updated = await this.prisma.appointment.update({
      where: { id: appointmentId },
      data: { publicManageToken },
      select: { publicManageToken: true },
    });
    return updated.publicManageToken!;
  }

  private manageUrl(slug: string, token: string) {
    const publicUrl = this.config.get<string>('WEB_PUBLIC_URL')?.replace(/\/$/, '') ||
      this.config.get<string>('WEB_ORIGIN')?.replace(/\/$/, '') ||
      'http://localhost:4200';
    return `${publicUrl}/reservar/${encodeURIComponent(slug)}/gestionar/${encodeURIComponent(token)}`;
  }

  private actionUrl(slug: string, token: string, action: 'confirmar' | 'cancelar') {
    return `${this.manageUrl(slug, token)}?accion=${action}`;
  }
}
