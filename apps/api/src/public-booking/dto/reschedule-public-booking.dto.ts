import { IsDateString } from 'class-validator';

export class ReschedulePublicBookingDto {
  @IsDateString()
  appointmentDate: string;
}
