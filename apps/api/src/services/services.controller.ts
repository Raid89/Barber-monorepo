import { Body, Controller, Delete, Get, Param, Patch, Post } from '@nestjs/common';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { JwtUser } from '../common/types/request-with-user';
import { CreateServiceDto } from './dto/create-service.dto';
import { UpdateServiceDto } from './dto/update-service.dto';
import { ServicesService } from './services.service';

@Controller('services')
export class ServicesController {
  constructor(private readonly servicesService: ServicesService) {}

  @Get()
  findAll(@CurrentUser() user: JwtUser) {
    return this.servicesService.findAll(user.businessId);
  }

  @Post()
  create(@CurrentUser() user: JwtUser, @Body() dto: CreateServiceDto) {
    return this.servicesService.create(user.businessId, dto);
  }

  @Patch(':id')
  update(@CurrentUser() user: JwtUser, @Param('id') id: string, @Body() dto: UpdateServiceDto) {
    return this.servicesService.update(user.businessId, id, dto);
  }

  @Delete(':id')
  remove(@CurrentUser() user: JwtUser, @Param('id') id: string) {
    return this.servicesService.remove(user.businessId, id);
  }
}
