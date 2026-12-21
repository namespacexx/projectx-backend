import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsArray,
  IsInt,
  IsOptional,
  IsString,
  Max,
  Min,
} from 'class-validator';

export class CompleteOnboardingDto {
  @ApiProperty({ example: ['Manufacturer', 'Exporter'] })
  @IsArray()
  @IsString({ each: true })
  roles!: string[];

  @ApiProperty({ example: 'Textiles & Apparel' })
  @IsString()
  industry!: string;

  @ApiProperty({ example: 'Coimbatore, Tamil Nadu' })
  @IsString()
  primaryLocation!: string;

  @ApiProperty({ example: 'Growing' })
  @IsString()
  businessStage!: string;

  @ApiPropertyOptional({ example: ['Bulk Buyers', 'Export Markets'] })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  interests?: string[];
}

export class UpdatePersonalProfileDto {
  @ApiPropertyOptional({ example: 'Aravindhan Sundaram' })
  @IsOptional()
  @IsString()
  fullName?: string;

  @ApiPropertyOptional({ example: '/uploads/avatars/avatar.jpg' })
  @IsOptional()
  @IsString()
  avatarUrl?: string;

  @ApiPropertyOptional({ example: 'Managing Director at Kovai Loom' })
  @IsOptional()
  @IsString()
  headline?: string;

  @ApiPropertyOptional({ example: ['Spinning Operations', 'Export Logistics'] })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  skills?: string[];

  @ApiPropertyOptional({ example: 10 })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(80)
  experienceYears?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  about?: string;

  @ApiPropertyOptional({ example: ['Bulk Buyers', 'Packaging Suppliers'] })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  networkingPreferences?: string[];

  @ApiPropertyOptional({ example: 'everyone' })
  @IsOptional()
  @IsString()
  contactPreference?: string;

  @ApiPropertyOptional({ example: ['Manufacturer', 'Supplier'] })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  roles?: string[];

  @ApiPropertyOptional({ example: 'Coimbatore, Tamil Nadu' })
  @IsOptional()
  @IsString()
  primaryLocation?: string;

  @ApiPropertyOptional({ example: 'Textiles & Apparel' })
  @IsOptional()
  @IsString()
  industry?: string;

  @ApiPropertyOptional({ example: 'Established' })
  @IsOptional()
  @IsString()
  businessStage?: string;
}
