import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsEmail, IsNotEmpty, IsOptional, IsString, MinLength } from 'class-validator';

export class RegisterDto {
  @ApiProperty({ example: 'Founder Name' })
  @IsString()
  @IsNotEmpty()
  fullName!: string;

  @ApiPropertyOptional({ example: 'founder@example.in' })
  @IsOptional()
  @IsEmail()
  email?: string;

  @ApiPropertyOptional({ example: '+919876543210' })
  @IsOptional()
  @IsString()
  phone?: string;

  @ApiProperty({ example: 'StrongPass123' })
  @IsString()
  @MinLength(6)
  password!: string;
}

export class LoginDto {
  @ApiProperty({ example: 'aravind@kovaitextiles.in' })
  @IsString()
  @IsNotEmpty()
  identifier!: string;

  @ApiProperty({ example: 'Demo@1234' })
  @IsString()
  @IsNotEmpty()
  password!: string;
}

export class RequestOtpDto {
  @ApiProperty({ example: 'founder@example.in' })
  @IsString()
  @IsNotEmpty()
  identifier!: string;
}

export class VerifyOtpDto {
  @ApiProperty({ example: 'founder@example.in' })
  @IsString()
  @IsNotEmpty()
  identifier!: string;

  @ApiProperty({ example: '123456' })
  @IsString()
  @IsNotEmpty()
  otp!: string;
}

export class ResetPasswordDto {
  @ApiProperty({ example: 'founder@example.in' })
  @IsString()
  @IsNotEmpty()
  identifier!: string;

  @ApiProperty({ example: '123456' })
  @IsString()
  @IsNotEmpty()
  otp!: string;

  @ApiProperty({ example: 'NewStrongPass123' })
  @IsString()
  @MinLength(6)
  newPassword!: string;
}

export class SendEmailOtpDto {
  @ApiProperty({ example: 'founder@example.in' })
  @IsEmail()
  email!: string;

  @ApiPropertyOptional({ example: 'Founder Name' })
  @IsOptional()
  @IsString()
  fullName?: string;
}

export class VerifyEmailOtpDto {
  @ApiProperty({ example: 'founder@example.in' })
  @IsEmail()
  email!: string;

  @ApiProperty({ example: '123456' })
  @IsString()
  @IsNotEmpty()
  otp!: string;

  @ApiPropertyOptional({ example: 'Founder Name' })
  @IsOptional()
  @IsString()
  fullName?: string;
}

export class SendRegisterOtpDto {
  @ApiProperty({ example: 'founder@example.in' })
  @IsEmail()
  email!: string;
}

export class RegisterWithOtpDto {
  @ApiProperty({ example: 'Founder Name' })
  @IsString()
  @IsNotEmpty()
  fullName!: string;

  @ApiProperty({ example: 'founder@example.in' })
  @IsEmail()
  email!: string;

  @ApiPropertyOptional({ example: '+919876543210' })
  @IsOptional()
  @IsString()
  phone?: string;

  @ApiProperty({ example: 'StrongPass@123' })
  @IsString()
  @MinLength(8)
  password!: string;

  @ApiProperty({ example: '123456' })
  @IsString()
  @IsNotEmpty()
  otp!: string;
}

export class SendRegisterLinkDto {
  @ApiProperty({ example: 'Founder Name' })
  @IsString()
  @IsNotEmpty()
  fullName!: string;

  @ApiProperty({ example: 'founder@example.in' })
  @IsEmail()
  email!: string;

  @ApiPropertyOptional({ example: '+919876543210' })
  @IsOptional()
  @IsString()
  phone?: string;

  @ApiProperty({ example: 'StrongPass@123' })
  @IsString()
  @MinLength(8)
  password!: string;
}

export class CheckRegisterLinkDto {
  @ApiProperty({ example: 'founder@example.in' })
  @IsEmail()
  email!: string;

  @ApiProperty({ example: 'StrongPass@123' })
  @IsString()
  @MinLength(8)
  password!: string;
}
