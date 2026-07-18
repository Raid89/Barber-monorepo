import { Body, Controller, Delete, Get, Param, Patch, Post, Query } from '@nestjs/common';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { JwtUser } from '../common/types/request-with-user';
import { AppointmentsService } from './appointments.service';
import { CreateAppointmentDto } from './dto/create-appointment.dto';
import { UpdateAppointmentDto } from './dto/update-appointment.dto';

@Controller('appointments')
export class AppointmentsController {
  constructor(private readonly appointmentsService: AppointmentsService) {}

  @Get()
  findAll(@CurrentUser() user: JwtUser) {
    return this.appointmentsService.findAll(user.businessId);
  }

  @Get('availability')
  availability(
    @CurrentUser() user: JwtUser,
    @Query('date') date: string,
    @Query('barberId') barberId: string,
    @Query('serviceId') serviceId: string,
    @Query('excludeAppointmentId') excludeAppointmentId?: string,
  ) {
    return this.appointmentsService.getAvailability(user.businessId, date, barberId, serviceId, excludeAppointmentId);
  }

  @Post()
  create(@CurrentUser() user: JwtUser, @Body() dto: CreateAppointmentDto) {
    return this.appointmentsService.create(user.businessId, dto);
  }

  @Patch(':id')
  update(@CurrentUser() user: JwtUser, @Param('id') id: string, @Body() dto: UpdateAppointmentDto) {
    return this.appointmentsService.update(user.businessId, id, dto);
  }

  @Delete(':id')
  remove(@CurrentUser() user: JwtUser, @Param('id') id: string) {
    return this.appointmentsService.remove(user.businessId, id);
  }
}
