import { Injectable } from '@nestjs/common';
import { AppointmentStatus } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class ReportsService {
  constructor(private readonly prisma: PrismaService) {}

  async salesSummary(businessId: string, range: { from?: string; to?: string } = {}) {
    const { start, end, from, to } = this.resolveRange(range);
    const appointments = await this.prisma.appointment.findMany({
      where: {
        businessId,
        appointmentDate: { gte: start, lt: end },
      },
      include: { service: true, barber: true },
      orderBy: { appointmentDate: 'asc' },
    });

    const revenueByService = new Map<string, { serviceId: string; serviceName: string; total: number }>();
    const revenueByBarber = new Map<string, { barberId: string; barberName: string; total: number; appointmentCount: number }>();
    const dailyRevenue = new Map<string, { date: string; revenue: number; appointmentCount: number }>();
    const statusCounts = new Map<AppointmentStatus, number>();
    const serviceCounts = new Map<string, { serviceId: string; serviceName: string; appointmentCount: number }>();

    let totalSales = 0;
    let completedCount = 0;
    for (const appointment of appointments) {
      statusCounts.set(appointment.status, (statusCounts.get(appointment.status) ?? 0) + 1);
      if (appointment.status === AppointmentStatus.cancelled) continue;

      const serviceCount = serviceCounts.get(appointment.serviceId) ?? {
        serviceId: appointment.serviceId,
        serviceName: appointment.service.name,
        appointmentCount: 0,
      };
      serviceCount.appointmentCount += 1;
      serviceCounts.set(appointment.serviceId, serviceCount);

      if (appointment.status !== AppointmentStatus.completed) continue;

      const price = Number(appointment.price);
      totalSales += price;
      completedCount += 1;
      const date = this.colombiaDate(appointment.appointmentDate);
      const day = dailyRevenue.get(date) ?? { date, revenue: 0, appointmentCount: 0 };
      day.revenue += price;
      day.appointmentCount += 1;
      dailyRevenue.set(date, day);

      const serviceItem = revenueByService.get(appointment.serviceId) ?? {
        serviceId: appointment.serviceId,
        serviceName: appointment.service.name,
        total: 0,
      };
      serviceItem.total += price;
      revenueByService.set(appointment.serviceId, serviceItem);

      const barberItem = revenueByBarber.get(appointment.barberId) ?? {
        barberId: appointment.barberId,
        barberName: appointment.barber.name,
        total: 0,
        appointmentCount: 0,
      };
      barberItem.total += price;
      barberItem.appointmentCount += 1;
      revenueByBarber.set(appointment.barberId, barberItem);
    }

    return {
      from,
      to,
      totalSales,
      appointmentCount: completedCount,
      totalAppointments: appointments.length,
      averageTicket: completedCount ? totalSales / completedCount : 0,
      revenueByService: Array.from(revenueByService.values()).sort((a, b) => b.total - a.total),
      revenueByBarber: Array.from(revenueByBarber.values()).sort((a, b) => b.total - a.total),
      dailyRevenue: this.fillDailyRevenue(from, to, dailyRevenue),
      statusCounts: Object.values(AppointmentStatus).map((status) => ({
        status,
        count: statusCounts.get(status) ?? 0,
      })),
      topServicesByAppointments: Array.from(serviceCounts.values()).sort((a, b) => b.appointmentCount - a.appointmentCount),
    };
  }

  private resolveRange(range: { from?: string; to?: string }) {
    const today = this.colombiaDate(new Date());
    const from = this.validDate(range.from) ?? this.shiftDate(today, -29);
    const to = this.validDate(range.to) ?? today;
    const orderedFrom = from <= to ? from : to;
    const orderedTo = from <= to ? to : from;
    const start = new Date(`${orderedFrom}T00:00:00-05:00`);
    const end = new Date(`${this.shiftDate(orderedTo, 1)}T00:00:00-05:00`);
    return { start, end, from: orderedFrom, to: orderedTo };
  }

  private validDate(value?: string) {
    if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return undefined;
    const date = new Date(`${value}T00:00:00-05:00`);
    return Number.isNaN(date.getTime()) ? undefined : value;
  }

  private fillDailyRevenue(
    from: string,
    to: string,
    values: Map<string, { date: string; revenue: number; appointmentCount: number }>,
  ) {
    const result: Array<{ date: string; revenue: number; appointmentCount: number }> = [];
    for (let date = from; date <= to; date = this.shiftDate(date, 1)) {
      result.push(values.get(date) ?? { date, revenue: 0, appointmentCount: 0 });
    }
    return result;
  }

  private shiftDate(date: string, days: number) {
    const value = new Date(`${date}T12:00:00-05:00`);
    value.setUTCDate(value.getUTCDate() + days);
    return this.colombiaDate(value);
  }

  private colombiaDate(date: Date) {
    return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Bogota', year: 'numeric', month: '2-digit', day: '2-digit' }).format(date);
  }
}
