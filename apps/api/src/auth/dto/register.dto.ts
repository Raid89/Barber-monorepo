import { IsEmail, IsString, Matches, MinLength } from 'class-validator';

export class RegisterDto {
  @IsString()
  @MinLength(2)
  businessName: string;

  @IsString()
  @MinLength(2)
  name: string;

  @IsEmail()
  email: string;

  @IsString()
  @Matches(/^\+?[0-9\s()-]{7,20}$/)
  phone: string;

  @IsString()
  @MinLength(8)
  password: string;
}
