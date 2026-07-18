import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateServiceDto } from './dto/create-service.dto';
import { UpdateServiceDto } from './dto/update-service.dto';

@Injectable()
export class ServicesService {
  constructor(private readonly prisma: PrismaService) {}

  findAll(businessId: string) {
    return this.prisma.service.findMany({ where: { businessId }, orderBy: { createdAt: 'desc' } });
  }

  create(businessId: string, dto: CreateServiceDto) {
    return this.prisma.service.create({ data: { ...dto, businessId } });
  }

  private async ensureExists(businessId: string, id: string) {
    const service = await this.prisma.service.findFirst({ where: { id, businessId } });
    if (!service) throw new NotFoundException('Servicio no encontrado');
    return service;
  }

  async update(businessId: string, id: string, dto: UpdateServiceDto) {
    await this.ensureExists(businessId, id);
    return this.prisma.service.update({ where: { id }, data: dto });
  }

  async remove(businessId: string, id: string) {
    await this.ensureExists(businessId, id);
    await this.prisma.service.delete({ where: { id } });
    return { deleted: true };
  }
}
