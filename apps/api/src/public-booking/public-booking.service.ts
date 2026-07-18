import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Prisma, AppointmentStatus } from '@prisma/client';
import { randomBytes } from 'crypto';
import { EmailService } from '../email/email.service';
import { PrismaService } from '../prisma/prisma.service';
import { CreatePublicBookingDto } from './dto/create-public-booking.dto';
import { ReschedulePublicBookingDto } from './dto/reschedule-public-booking.dto';

type Schedule = { dayOfWeek: number; enabled: boolean; startTime: string; endTime: string };
const CONSENT_VERSION = '2026-06-22';
const COLOMBIA_OFFSET = '-05:00';

@Injectable()
export class PublicBookingService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly email: EmailService,
    private readonly config: ConfigService,
  ) {}

  async getBusiness(slug: string) {
    const business = await this.findBusiness(slug);
    const [barbers, services] = await Promise.all([
      this.prisma.barber.findMany({
        where: { businessId: business.id, isActive: true },
        select: { id: true, name: true },
        orderBy: { name: 'asc' },
      }),
      this.prisma.service.findMany({
        where: { businessId: business.id, isActive: true },
        select: { id: true, name: true, price: true, durationMinutes: true },
        orderBy: { name: 'asc' },
      }),
    ]);

    return {
      business: {
        name: business.name,
        slug: business.slug,
        privacyEmail: business.privacyEmail,
        privacyPhone: business.privacyPhone,
        bookingPrimaryColor: business.bookingPrimaryColor,
        bookingAccentColor: business.bookingAccentColor,
        bookingBackgroundColor: business.bookingBackgroundColor,
      },
      barbers,
      services,
      consentVersion: CONSENT_VERSION,
    };
  }

  async getAvailability(slug: string, date: string, barberId: string, serviceId: string) {
    this.validateDate(date);
    const business = await this.findBusiness(slug);
    const { barber, service } = await this.findBookingRelations(business.id, barberId, serviceId);
    const schedule = this.scheduleForDate(barber.availability, date);
    if (!schedule?.enabled) return { slots: [] };

    const { start, end } = this.dayBounds(date);
    const appointments = await this.prisma.appointment.findMany({
      where: {
        businessId: business.id,
        barberId,
        status: { not: AppointmentStatus.cancelled },
        appointmentDate: { gte: start, lt: end },
      },
      include: { service: { select: { durationMinutes: true } } },
    });

    const slots: string[] = [];
    const opening = new Date(`${date}T${schedule.startTime}:00${COLOMBIA_OFFSET}`);
    const closing = new Date(`${date}T${schedule.endTime}:00${COLOMBIA_OFFSET}`);
    const now = new Date();

    for (let slot = opening; this.addMinutes(slot, service.durationMinutes) <= closing; slot = this.addMinutes(slot, 30)) {
      const slotEnd = this.addMinutes(slot, service.durationMinutes);
      const overlaps = appointments.some((appointment) => {
        const appointmentEnd = this.addMinutes(appointment.appointmentDate, appointment.service.durationMinutes);
        return appointment.appointmentDate < slotEnd && appointmentEnd > slot;
      });
      if (slot > now && !overlaps) slots.push(slot.toISOString());
    }

    return { slots };
  }

  async create(slug: string, dto: CreatePublicBookingDto) {
    if (!dto.dataConsent) throw new BadRequestException('Debes autorizar el tratamiento de datos personales');
    const business = await this.findBusiness(slug);
    const appointmentDate = new Date(dto.appointmentDate);
    if (Number.isNaN(appointmentDate.getTime()) || appointmentDate <= new Date()) {
      throw new BadRequestException('La fecha seleccionada no es válida');
    }

    try {
      return await this.prisma.$transaction(async (tx) => {
        const { barber, service } = await this.findBookingRelations(business.id, dto.barberId, dto.serviceId, tx);
        await this.ensureSlotAvailable(tx, business.id, barber, service, appointmentDate);

        const phone = dto.phone.replace(/\s+/g, ' ').trim();
        const email = dto.email.trim().toLowerCase();
        let client = await tx.client.findFirst({ where: { businessId: business.id, email } });
        if (client) {
          client = await tx.client.update({ where: { id: client.id }, data: { name: dto.name.trim(), phone } });
        } else {
          client = await tx.client.create({ data: { businessId: business.id, name: dto.name.trim(), phone, email } });
        }

        const publicManageToken = this.createManageToken();
        const appointment = await tx.appointment.create({
          data: {
            businessId: business.id,
            clientId: client.id,
            barberId: barber.id,
            serviceId: service.id,
            appointmentDate,
            status: AppointmentStatus.confirmed,
            price: service.price,
            bookingSource: 'public_web',
            publicManageToken,
            dataConsentAt: new Date(),
            dataConsentVersion: CONSENT_VERSION,
          },
          select: {
            id: true,
            appointmentDate: true,
            publicManageToken: true,
            client: { select: { name: true, email: true } },
            barber: { select: { name: true } },
            service: { select: { name: true, durationMinutes: true } },
          },
        });

        const result = { ...appointment, businessName: business.name };
        void this.email.sendBookingConfirmed({
          to: appointment.client.email,
          clientName: appointment.client.name,
          businessName: business.name,
          appointmentDate: appointment.appointmentDate,
          barberName: appointment.barber.name,
          serviceName: appointment.service.name,
          serviceDurationMinutes: appointment.service.durationMinutes,
          manageUrl: this.manageUrl(business.slug, publicManageToken),
          confirmUrl: this.actionUrl(business.slug, publicManageToken, 'confirmar'),
          cancelUrl: this.actionUrl(business.slug, publicManageToken, 'cancelar'),
        });
        return result;
      }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
    } catch (error) {
      if (error instanceof ConflictException || error instanceof BadRequestException || error instanceof NotFoundException) throw error;
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2034') {
        throw new ConflictException('Este horario acaba de ser reservado. Selecciona otro.');
      }
      throw error;
    }
  }

  async getManagedBooking(slug: string, token: string) {
    const business = await this.findBusiness(slug);
    const appointment = await this.findManagedAppointment(business.id, token);
    return {
      id: appointment.id,
      appointmentDate: appointment.appointmentDate,
      status: appointment.status,
      businessName: business.name,
      theme: this.businessTheme(business),
      client: { name: appointment.client.name, phone: appointment.client.phone },
      barber: { id: appointment.barber.id, name: appointment.barber.name },
      service: {
        id: appointment.service.id,
        name: appointment.service.name,
        price: appointment.service.price,
        durationMinutes: appointment.service.durationMinutes,
      },
      canModify: this.canModify(appointment),
    };
  }

  async getManagedAvailability(slug: string, token: string, date: string) {
    this.validateDate(date);
    const business = await this.findBusiness(slug);
    const appointment = await this.findManagedAppointment(business.id, token);
    if (!this.canModify(appointment)) throw new BadRequestException('Esta cita ya no se puede modificar');

    const schedule = this.scheduleForDate(appointment.barber.availability, date);
    if (!schedule?.enabled) return { slots: [] };

    const { start, end } = this.dayBounds(date);
    const appointments = await this.prisma.appointment.findMany({
      where: {
        businessId: business.id,
        barberId: appointment.barberId,
        id: { not: appointment.id },
        status: { not: AppointmentStatus.cancelled },
        appointmentDate: { gte: start, lt: end },
      },
      include: { service: { select: { durationMinutes: true } } },
    });

    const slots: string[] = [];
    const opening = new Date(`${date}T${schedule.startTime}:00${COLOMBIA_OFFSET}`);
    const closing = new Date(`${date}T${schedule.endTime}:00${COLOMBIA_OFFSET}`);
    const now = new Date();

    for (let slot = opening; this.addMinutes(slot, appointment.service.durationMinutes) <= closing; slot = this.addMinutes(slot, 30)) {
      const slotEnd = this.addMinutes(slot, appointment.service.durationMinutes);
      const overlaps = appointments.some((item) => {
        const appointmentEnd = this.addMinutes(item.appointmentDate, item.service.durationMinutes);
        return item.appointmentDate < slotEnd && appointmentEnd > slot;
      });
      if (slot > now && !overlaps) slots.push(slot.toISOString());
    }

    return { slots };
  }

  async reschedule(slug: string, token: string, dto: ReschedulePublicBookingDto) {
    const business = await this.findBusiness(slug);
    const appointmentDate = new Date(dto.appointmentDate);
    if (Number.isNaN(appointmentDate.getTime()) || appointmentDate <= new Date()) {
      throw new BadRequestException('La fecha seleccionada no es válida');
    }

    try {
      return await this.prisma.$transaction(async (tx) => {
        const appointment = await this.findManagedAppointment(business.id, token, tx);
        if (!this.canModify(appointment)) throw new BadRequestException('Esta cita ya no se puede modificar');
        await this.ensureSlotAvailable(
          tx,
          business.id,
          { id: appointment.barberId, availability: appointment.barber.availability },
          { id: appointment.serviceId, durationMinutes: appointment.service.durationMinutes },
          appointmentDate,
          appointment.id,
        );

        const updated = await tx.appointment.update({
          where: { id: appointment.id },
          data: { appointmentDate, status: AppointmentStatus.confirmed, reminderSentAt: null },
          select: {
            id: true,
            appointmentDate: true,
            status: true,
            client: { select: { name: true, phone: true, email: true } },
            barber: { select: { id: true, name: true } },
            service: { select: { id: true, name: true, price: true, durationMinutes: true } },
          },
        });

        void this.email.sendBookingRescheduled({
          to: updated.client.email,
          clientName: updated.client.name,
          businessName: business.name,
          appointmentDate: updated.appointmentDate,
          barberName: updated.barber.name,
          serviceName: updated.service.name,
          serviceDurationMinutes: updated.service.durationMinutes,
          manageUrl: this.manageUrl(business.slug, token),
          confirmUrl: this.actionUrl(business.slug, token, 'confirmar'),
          cancelUrl: this.actionUrl(business.slug, token, 'cancelar'),
        });
        return { ...updated, businessName: business.name, theme: this.businessTheme(business), canModify: this.canModify(updated) };
      }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
    } catch (error) {
      if (error instanceof ConflictException || error instanceof BadRequestException || error instanceof NotFoundException) throw error;
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2034') {
        throw new ConflictException('Este horario acaba de ser reservado. Selecciona otro.');
      }
      throw error;
    }
  }

  async cancel(slug: string, token: string) {
    const business = await this.findBusiness(slug);
    const appointment = await this.findManagedAppointment(business.id, token);
    if (!this.canModify(appointment)) throw new BadRequestException('Esta cita ya no se puede cancelar');
    await this.prisma.appointment.update({
      where: { id: appointment.id },
      data: { status: AppointmentStatus.cancelled },
    });
    void this.email.sendBookingCancelled({
      to: appointment.client.email,
      clientName: appointment.client.name,
      businessName: business.name,
      appointmentDate: appointment.appointmentDate,
      barberName: appointment.barber.name,
      serviceName: appointment.service.name,
      serviceDurationMinutes: appointment.service.durationMinutes,
      manageUrl: this.manageUrl(business.slug, token),
    });
    return { cancelled: true };
  }

  async confirm(slug: string, token: string) {
    const business = await this.findBusiness(slug);
    const appointment = await this.findManagedAppointment(business.id, token);
    if (!this.canModify(appointment)) throw new BadRequestException('Esta cita ya no se puede confirmar');
    const updated = await this.prisma.appointment.update({
      where: { id: appointment.id },
      data: { status: AppointmentStatus.confirmed },
      select: {
        id: true,
        appointmentDate: true,
        status: true,
        client: { select: { name: true, phone: true, email: true } },
        barber: { select: { id: true, name: true } },
        service: { select: { id: true, name: true, price: true, durationMinutes: true } },
      },
    });
    return { ...updated, businessName: business.name, theme: this.businessTheme(business), canModify: this.canModify(updated) };
  }

  private async ensureSlotAvailable(
    tx: Prisma.TransactionClient,
    businessId: string,
    barber: { id: string; availability: Prisma.JsonValue | null },
    service: { id: string; durationMinutes: number },
    appointmentDate: Date,
    excludeAppointmentId?: string,
  ) {
    const date = this.colombiaDate(appointmentDate);
    const schedule = this.scheduleForDate(barber.availability, date);
    const time = this.colombiaTime(appointmentDate);
    const appointmentEnd = this.addMinutes(appointmentDate, service.durationMinutes);
    const endTime = this.colombiaTime(appointmentEnd);
    if (!schedule?.enabled || time < schedule.startTime || endTime > schedule.endTime || appointmentDate <= new Date()) {
      throw new BadRequestException('El horario está fuera de la jornada del barbero');
    }

    const { start, end } = this.dayBounds(date);
    const busy = await tx.appointment.findMany({
      where: {
        businessId,
        barberId: barber.id,
        id: excludeAppointmentId ? { not: excludeAppointmentId } : undefined,
        status: { not: AppointmentStatus.cancelled },
        appointmentDate: { gte: start, lt: end },
      },
      include: { service: { select: { durationMinutes: true } } },
    });
    if (busy.some((item) => item.appointmentDate < appointmentEnd && this.addMinutes(item.appointmentDate, item.service.durationMinutes) > appointmentDate)) {
      throw new ConflictException('Este horario ya no está disponible');
    }
  }

  private async findBusiness(slug: string) {
    const business = await this.prisma.business.findFirst({ where: { slug, isActive: true } });
    if (!business) throw new NotFoundException('Barbería no encontrada');
    return business;
  }

  private async findBookingRelations(
    businessId: string,
    barberId: string,
    serviceId: string,
    db: Prisma.TransactionClient | PrismaService = this.prisma,
  ) {
    const [barber, service] = await Promise.all([
      db.barber.findFirst({ where: { id: barberId, businessId, isActive: true } }),
      db.service.findFirst({ where: { id: serviceId, businessId, isActive: true } }),
    ]);
    if (!barber) throw new NotFoundException('Barbero no disponible');
    if (!service) throw new NotFoundException('Servicio no disponible');
    return { barber, service };
  }

  private async findManagedAppointment(
    businessId: string,
    token: string,
    db: Prisma.TransactionClient | PrismaService = this.prisma,
  ) {
    if (!token || token.length < 24) throw new NotFoundException('Reserva no encontrada');
    const appointment = await db.appointment.findFirst({
      where: { businessId, publicManageToken: token },
      include: {
        client: { select: { name: true, phone: true, email: true } },
        barber: { select: { id: true, name: true, availability: true } },
        service: { select: { id: true, name: true, price: true, durationMinutes: true } },
      },
    });
    if (!appointment) throw new NotFoundException('Reserva no encontrada');
    return appointment;
  }

  private canModify(appointment: { appointmentDate: Date; status: AppointmentStatus }) {
    return appointment.status !== AppointmentStatus.cancelled &&
      appointment.status !== AppointmentStatus.completed &&
      appointment.appointmentDate > new Date();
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

  private businessTheme(business: {
    bookingPrimaryColor: string;
    bookingAccentColor: string;
    bookingBackgroundColor: string;
  }) {
    return {
      primaryColor: business.bookingPrimaryColor,
      accentColor: business.bookingAccentColor,
      backgroundColor: business.bookingBackgroundColor,
    };
  }

  private scheduleForDate(value: Prisma.JsonValue | null, date: string) {
    const schedules = (Array.isArray(value) ? value : this.defaultSchedule()) as Schedule[];
    const dayOfWeek = new Date(`${date}T12:00:00Z`).getUTCDay();
    return schedules.find((item) => item.dayOfWeek === dayOfWeek);
  }

  private defaultSchedule(): Schedule[] {
    return Array.from({ length: 7 }, (_, dayOfWeek) => ({
      dayOfWeek,
      enabled: dayOfWeek !== 0,
      startTime: '09:00',
      endTime: '19:00',
    }));
  }

  private validateDate(date: string) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new BadRequestException('Fecha inválida');
    const selected = new Date(`${date}T00:00:00${COLOMBIA_OFFSET}`);
    const limit = this.addMinutes(new Date(), 60 * 24 * 60);
    if (Number.isNaN(selected.getTime()) || selected > limit) throw new BadRequestException('La fecha está fuera del rango permitido');
  }

  private dayBounds(date: string) {
    const start = new Date(`${date}T00:00:00${COLOMBIA_OFFSET}`);
    return { start, end: this.addMinutes(start, 24 * 60) };
  }

  private colombiaDate(date: Date) {
    return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Bogota', year: 'numeric', month: '2-digit', day: '2-digit' }).format(date);
  }

  private colombiaTime(date: Date) {
    return new Intl.DateTimeFormat('en-GB', { timeZone: 'America/Bogota', hour: '2-digit', minute: '2-digit', hour12: false }).format(date);
  }

  private addMinutes(date: Date, minutes: number) {
    return new Date(date.getTime() + minutes * 60_000);
  }
}
