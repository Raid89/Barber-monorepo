import { Body, Controller, Delete, Get, Param, Patch, Post } from '@nestjs/common';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { JwtUser } from '../common/types/request-with-user';
import { ClientsService } from './clients.service';
import { CreateClientDto } from './dto/create-client.dto';
import { UpdateClientDto } from './dto/update-client.dto';

@Controller('clients')
export class ClientsController {
  constructor(private readonly clientsService: ClientsService) {}

  @Get()
  findAll(@CurrentUser() user: JwtUser) {
    return this.clientsService.findAll(user.businessId);
  }

  @Post()
  create(@CurrentUser() user: JwtUser, @Body() dto: CreateClientDto) {
    return this.clientsService.create(user.businessId, dto);
  }

  @Get(':id')
  findOne(@CurrentUser() user: JwtUser, @Param('id') id: string) {
    return this.clientsService.findOne(user.businessId, id);
  }

  @Patch(':id')
  update(@CurrentUser() user: JwtUser, @Param('id') id: string, @Body() dto: UpdateClientDto) {
    return this.clientsService.update(user.businessId, id, dto);
  }

  @Delete(':id')
  remove(@CurrentUser() user: JwtUser, @Param('id') id: string) {
    return this.clientsService.remove(user.businessId, id);
  }
}
