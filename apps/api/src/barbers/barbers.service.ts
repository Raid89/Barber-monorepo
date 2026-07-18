import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CreateBarberDto } from './dto/create-barber.dto';
import { UpdateBarberDto } from './dto/update-barber.dto';

@Injectable()
export class BarbersService {
  constructor(private readonly prisma: PrismaService) {}

  findAll(businessId: string) {
    return this.prisma.barber.findMany({ where: { businessId }, orderBy: { createdAt: 'desc' } });
  }

  create(businessId: string, dto: CreateBarberDto) {
    this.validateAvailability(dto.availability);
    return this.prisma.barber.create({
      data: {
        ...dto,
        businessId,
        availability: dto.availability as unknown as Prisma.InputJsonValue | undefined,
      },
    });
  }

  private async ensureExists(businessId: string, id: string) {
    const barber = await this.prisma.barber.findFirst({ where: { id, businessId } });
    if (!barber) throw new NotFoundException('Barbero no encontrado');
    return barber;
  }

  async update(businessId: string, id: string, dto: UpdateBarberDto) {
    await this.ensureExists(businessId, id);
    this.validateAvailability(dto.availability);
    return this.prisma.barber.update({
      where: { id },
      data: {
        ...dto,
        availability: dto.availability as unknown as Prisma.InputJsonValue | undefined,
      },
    });
  }

  async remove(businessId: string, id: string) {
    await this.ensureExists(businessId, id);
    await this.prisma.barber.delete({ where: { id } });
    return { deleted: true };
  }

  private validateAvailability(availability?: CreateBarberDto['availability']) {
    if (!availability) return;
    const days = new Set<number>();
    for (const schedule of availability) {
      if (days.has(schedule.dayOfWeek)) throw new BadRequestException('Cada día debe aparecer una sola vez');
      days.add(schedule.dayOfWeek);
      if (schedule.enabled && schedule.startTime >= schedule.endTime) {
        throw new BadRequestException('La hora de entrada debe ser anterior a la hora de salida');
      }
    }
  }
}
