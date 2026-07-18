import { Body, Controller, Get, Patch } from '@nestjs/common';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { JwtUser } from '../common/types/request-with-user';
import { BusinessesService } from './businesses.service';
import { UpdateBusinessDto } from './dto/update-business.dto';

@Controller('businesses')
export class BusinessesController {
  constructor(private readonly businessesService: BusinessesService) {}

  @Get('current')
  current(@CurrentUser() user: JwtUser) {
    return this.businessesService.current(user.businessId);
  }

  @Patch('current')
  update(@CurrentUser() user: JwtUser, @Body() dto: UpdateBusinessDto) {
    return this.businessesService.update(user.businessId, dto);
  }
}
