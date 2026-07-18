import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateClientDto } from './dto/create-client.dto';
import { UpdateClientDto } from './dto/update-client.dto';

@Injectable()
export class ClientsService {
  constructor(private readonly prisma: PrismaService) {}

  findAll(businessId: string) {
    return this.prisma.client.findMany({
      where: { businessId },
      orderBy: { createdAt: 'desc' },
    });
  }

  create(businessId: string, dto: CreateClientDto) {
    return this.prisma.client.create({ data: { ...dto, businessId } });
  }

  async findOne(businessId: string, id: string) {
    const client = await this.prisma.client.findFirst({ where: { id, businessId } });
    if (!client) throw new NotFoundException('Cliente no encontrado');
    return client;
  }

  async update(businessId: string, id: string, dto: UpdateClientDto) {
    await this.findOne(businessId, id);
    return this.prisma.client.update({ where: { id }, data: dto });
  }

  async remove(businessId: string, id: string) {
    await this.findOne(businessId, id);
    await this.prisma.client.delete({ where: { id } });
    return { deleted: true };
  }
}
