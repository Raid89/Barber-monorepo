import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Prisma } from '@prisma/client';
import { randomBytes } from 'crypto';
import { EmailService } from '../email/email.service';
import { PrismaService } from '../prisma/prisma.service';
import { CreateAppointmentDto } from './dto/create-appointment.dto';
import { UpdateAppointmentDto } from './dto/update-appointment.dto';

@Injectable()
export class AppointmentsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly email: EmailService,
    private readonly config: ConfigService,
  ) {}

  findAll(businessId: string) {
    return this.prisma.appointment.findMany({
      where: { businessId },
      include: { client: true, barber: true, service: true },
      orderBy: { appointmentDate: 'desc' },
    });
  }

  async getAvailability(
    businessId: string,
    date: string,
    barberId: string,
    serviceId: string,
    excludeAppointmentId?: string,
  ) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new BadRequestException('Fecha inválida');

    const [service, barber] = await Promise.all([
      this.prisma.service.findFirst({
        where: { id: serviceId, businessId, isActive: true },
        select: { durationMinutes: true },
      }),
      this.prisma.barber.findFirst({
        where: { id: barberId, businessId, isActive: true },
        select: { availability: true },
      }),
    ]);
    if (!service) throw new NotFoundException('Servicio no encontrado');
    if (!barber) throw new NotFoundException('Barbero no disponible');

    const schedule = this.scheduleForDate(barber.availability, date);
    if (!schedule?.enabled) return { slots: [] };

    const searchStart = new Date(`${date}T00:00:00-05:00`);
    const searchEnd = this.addMinutes(searchStart, 24 * 60);
    const busyAppointments = await this.prisma.appointment.findMany({
      where: {
        businessId,
        barberId,
        id: excludeAppointmentId ? { not: excludeAppointmentId } : undefined,
        status: { not: 'cancelled' },
        appointmentDate: {
          gte: searchStart,
          lt: searchEnd,
        },
      },
      include: { service: true },
    });

    const slots: string[] = [];
    const opening = new Date(`${date}T${schedule.startTime}:00-05:00`);
    const closing = new Date(`${date}T${schedule.endTime}:00-05:00`);
    const now = new Date();

    for (let slot = opening; this.addMinutes(slot, service.durationMinutes) <= closing; slot = this.addMinutes(slot, 30)) {
      const slotEnd = this.addMinutes(slot, service.durationMinutes);
      const overlaps = busyAppointments.some((appointment) => {
        const existingEnd = this.addMinutes(appointment.appointmentDate, appointment.service.durationMinutes);
        return appointment.appointmentDate < slotEnd && existingEnd > slot;
      });
      if (slot > now && !overlaps) slots.push(slot.toISOString());
    }

    return { slots };
  }

  async create(businessId: string, dto: CreateAppointmentDto) {
    await this.validateRelations(businessId, dto.clientId, dto.barberId, dto.serviceId);
    await this.validateAvailability(businessId, dto.barberId, dto.serviceId, new Date(dto.appointmentDate));
    const publicManageToken = this.createManageToken();
    const appointment = await this.prisma.appointment.create({
      data: {
        ...dto,
        businessId,
        appointmentDate: new Date(dto.appointmentDate),
        publicManageToken,
      },
      include: { business: true, client: true, barber: true, service: true },
    });

    if (
      appointment.client.email &&
      appointment.appointmentDate > new Date() &&
      appointment.status !== 'cancelled' &&
      appointment.status !== 'completed'
    ) {
      void this.email.sendBookingConfirmed({
        to: appointment.client.email,
        clientName: appointment.client.name,
        businessName: appointment.business.name,
        appointmentDate: appointment.appointmentDate,
        barberName: appointment.barber.name,
        serviceName: appointment.service.name,
        serviceDurationMinutes: appointment.service.durationMinutes,
        manageUrl: this.manageUrl(appointment.business.slug, publicManageToken),
        confirmUrl: this.actionUrl(appointment.business.slug, publicManageToken, 'confirmar'),
        cancelUrl: this.actionUrl(appointment.business.slug, publicManageToken, 'cancelar'),
      });
    }

    return appointment;
  }

  private async ensureExists(businessId: string, id: string) {
    const appointment = await this.prisma.appointment.findFirst({ where: { id, businessId } });
    if (!appointment) throw new NotFoundException('Cita no encontrada');
    return appointment;
  }

  async update(businessId: string, id: string, dto: UpdateAppointmentDto) {
    const current = await this.ensureExists(businessId, id);
    await this.validateRelations(
      businessId,
      dto.clientId ?? current.clientId,
      dto.barberId ?? current.barberId,
      dto.serviceId ?? current.serviceId,
    );
    await this.validateAvailability(
      businessId,
      dto.barberId ?? current.barberId,
      dto.serviceId ?? current.serviceId,
      dto.appointmentDate ? new Date(dto.appointmentDate) : current.appointmentDate,
      id,
    );

    return this.prisma.appointment.update({
      where: { id },
      data: {
        ...dto,
        appointmentDate: dto.appointmentDate ? new Date(dto.appointmentDate) : undefined,
        reminderSentAt: dto.appointmentDate ? null : undefined,
      },
      include: { client: true, barber: true, service: true },
    });
  }

  async remove(businessId: string, id: string) {
    await this.ensureExists(businessId, id);
    await this.prisma.appointment.delete({ where: { id } });
    return { deleted: true };
  }

  private async validateRelations(
    businessId: string,
    clientId: string,
    barberId: string,
    serviceId: string,
  ) {
    const [client, barber, service] = await Promise.all([
      this.prisma.client.findFirst({ where: { id: clientId, businessId } }),
      this.prisma.barber.findFirst({ where: { id: barberId, businessId } }),
      this.prisma.service.findFirst({ where: { id: serviceId, businessId } }),
    ]);

    if (!client) throw new NotFoundException('Cliente no encontrado');
    if (!barber) throw new NotFoundException('Barbero no encontrado');
    if (!service) throw new NotFoundException('Servicio no encontrado');
  }

  private async validateAvailability(
    businessId: string,
    barberId: string,
    serviceId: string,
    appointmentDate: Date,
    excludeAppointmentId?: string,
  ) {
    const [service, barber] = await Promise.all([this.prisma.service.findFirst({
      where: { id: serviceId, businessId },
      select: { durationMinutes: true },
    }), this.prisma.barber.findFirst({
      where: { id: barberId, businessId },
      select: { availability: true, isActive: true },
    })]);
    if (!service) throw new NotFoundException('Servicio no encontrado');
    if (!barber?.isActive) throw new BadRequestException('El barbero no está activo');

    const rangeStart = new Date(appointmentDate);
    const rangeEnd = this.addMinutes(rangeStart, service.durationMinutes);
    const date = this.colombiaDate(rangeStart);
    const schedule = this.scheduleForDate(barber.availability, date);
    const startTime = this.colombiaTime(rangeStart);
    const endTime = this.colombiaTime(rangeEnd);
    if (!schedule?.enabled || startTime < schedule.startTime || endTime > schedule.endTime) {
      throw new BadRequestException('La cita está fuera del horario laboral del barbero');
    }
    const searchStart = new Date(`${date}T00:00:00-05:00`);
    const searchEnd = this.addMinutes(searchStart, 24 * 60);

    const busyAppointments = await this.prisma.appointment.findMany({
      where: {
        businessId,
        barberId,
        id: excludeAppointmentId ? { not: excludeAppointmentId } : undefined,
        status: { not: 'cancelled' },
        appointmentDate: {
          gte: searchStart,
          lt: searchEnd,
        },
      },
      include: { service: true },
    });

    const hasOverlap = busyAppointments.some((appointment) => {
      const existingStart = appointment.appointmentDate;
      const existingEnd = this.addMinutes(existingStart, appointment.service.durationMinutes);
      return existingStart < rangeEnd && existingEnd > rangeStart;
    });

    if (hasOverlap) {
      throw new BadRequestException('El barbero ya tiene una cita que se cruza con este horario');
    }
  }

  private addMinutes(date: Date, minutes: number) {
    return new Date(date.getTime() + minutes * 60_000);
  }

  private scheduleForDate(value: Prisma.JsonValue | null, date: string) {
    type Schedule = { dayOfWeek: number; enabled: boolean; startTime: string; endTime: string };
    const schedules = (Array.isArray(value) ? value : Array.from({ length: 7 }, (_, dayOfWeek) => ({
      dayOfWeek,
      enabled: dayOfWeek !== 0,
      startTime: '09:00',
      endTime: '19:00',
    }))) as Schedule[];
    const dayOfWeek = new Date(`${date}T12:00:00Z`).getUTCDay();
    return schedules.find((item) => item.dayOfWeek === dayOfWeek);
  }

  private colombiaDate(date: Date) {
    return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Bogota', year: 'numeric', month: '2-digit', day: '2-digit' }).format(date);
  }

  private colombiaTime(date: Date) {
    return new Intl.DateTimeFormat('en-GB', { timeZone: 'America/Bogota', hour: '2-digit', minute: '2-digit', hour12: false }).format(date);
  }

  private createManageToken() {
    return randomBytes(24).toString('base64url');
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
