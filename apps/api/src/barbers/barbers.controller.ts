import { Body, Controller, Delete, Get, Param, Patch, Post } from '@nestjs/common';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { JwtUser } from '../common/types/request-with-user';
import { BarbersService } from './barbers.service';
import { CreateBarberDto } from './dto/create-barber.dto';
import { UpdateBarberDto } from './dto/update-barber.dto';

@Controller('barbers')
export class BarbersController {
  constructor(private readonly barbersService: BarbersService) {}

  @Get()
  findAll(@CurrentUser() user: JwtUser) {
    return this.barbersService.findAll(user.businessId);
  }

  @Post()
  create(@CurrentUser() user: JwtUser, @Body() dto: CreateBarberDto) {
    return this.barbersService.create(user.businessId, dto);
  }

  @Patch(':id')
  update(@CurrentUser() user: JwtUser, @Param('id') id: string, @Body() dto: UpdateBarberDto) {
    return this.barbersService.update(user.businessId, id, dto);
  }

  @Delete(':id')
  remove(@CurrentUser() user: JwtUser, @Param('id') id: string) {
    return this.barbersService.remove(user.businessId, id);
  }
}
