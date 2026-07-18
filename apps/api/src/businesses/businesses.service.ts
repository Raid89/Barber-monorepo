import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { UpdateBusinessDto } from './dto/update-business.dto';

@Injectable()
export class BusinessesService {
  constructor(private readonly prisma: PrismaService) {}

  async current(businessId: string) {
    const business = await this.prisma.business.findFirst({ where: { id: businessId } });
    if (!business) throw new NotFoundException('Negocio no encontrado');
    return business;
  }

  async update(businessId: string, dto: UpdateBusinessDto) {
    await this.current(businessId);
    return this.prisma.business.update({ where: { id: businessId }, data: dto });
  }
}
