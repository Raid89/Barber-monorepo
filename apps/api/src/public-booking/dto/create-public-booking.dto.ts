import { IsBoolean, IsDateString, IsEmail, IsString, Matches, MinLength } from 'class-validator';

export class CreatePublicBookingDto {
  @IsString()
  @MinLength(2)
  name: string;

  @IsString()
  @Matches(/^\+?[0-9\s()-]{7,20}$/)
  phone: string;

  @IsEmail()
  email: string;

  @IsString()
  barberId: string;

  @IsString()
  serviceId: string;

  @IsDateString()
  appointmentDate: string;

  @IsBoolean()
  dataConsent: boolean;
}
