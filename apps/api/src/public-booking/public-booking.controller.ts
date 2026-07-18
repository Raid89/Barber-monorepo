import { Body, Controller, Get, Param, Patch, Post, Query } from '@nestjs/common';
import { Public } from '../common/decorators/public.decorator';
import { CreatePublicBookingDto } from './dto/create-public-booking.dto';
import { ReschedulePublicBookingDto } from './dto/reschedule-public-booking.dto';
import { PublicBookingService } from './public-booking.service';

@Public()
@Controller('public/booking')
export class PublicBookingController {
  constructor(private readonly bookingService: PublicBookingService) {}

  @Get(':slug')
  business(@Param('slug') slug: string) {
    return this.bookingService.getBusiness(slug);
  }

  @Get(':slug/availability')
  availability(
    @Param('slug') slug: string,
    @Query('date') date: string,
    @Query('barberId') barberId: string,
    @Query('serviceId') serviceId: string,
  ) {
    return this.bookingService.getAvailability(slug, date, barberId, serviceId);
  }

  @Post(':slug')
  create(@Param('slug') slug: string, @Body() dto: CreatePublicBookingDto) {
    return this.bookingService.create(slug, dto);
  }

  @Get(':slug/manage/:token')
  manage(@Param('slug') slug: string, @Param('token') token: string) {
    return this.bookingService.getManagedBooking(slug, token);
  }

  @Get(':slug/manage/:token/availability')
  managedAvailability(
    @Param('slug') slug: string,
    @Param('token') token: string,
    @Query('date') date: string,
  ) {
    return this.bookingService.getManagedAvailability(slug, token, date);
  }

  @Patch(':slug/manage/:token/reschedule')
  reschedule(
    @Param('slug') slug: string,
    @Param('token') token: string,
    @Body() dto: ReschedulePublicBookingDto,
  ) {
    return this.bookingService.reschedule(slug, token, dto);
  }

  @Patch(':slug/manage/:token/confirm')
  confirm(@Param('slug') slug: string, @Param('token') token: string) {
    return this.bookingService.confirm(slug, token);
  }

  @Patch(':slug/manage/:token/cancel')
  cancel(@Param('slug') slug: string, @Param('token') token: string) {
    return this.bookingService.cancel(slug, token);
  }
}
