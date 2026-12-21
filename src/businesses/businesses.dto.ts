import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsInt, IsNotEmpty, IsOptional, IsString, Max, Min } from 'class-validator';

export class UpsertCompanyDto {
  @ApiProperty({ example: 'Salem Precision Castings Pvt Ltd' })
  @IsString()
  @IsNotEmpty()
  companyName!: string;

  @ApiPropertyOptional({ example: '/uploads/logos/company.png' })
  @IsOptional()
  @IsString()
  logoUrl?: string;

  @ApiPropertyOptional({ example: 'ISO-certified aluminium & iron castings supplier' })
  @IsOptional()
  @IsString()
  description?: string;

  @ApiProperty({ example: 'Industrial Machinery & Auto' })
  @IsString()
  @IsNotEmpty()
  industry!: string;

  @ApiPropertyOptional({ example: 'Foundry & Castings' })
  @IsOptional()
  @IsString()
  category?: string;

  @ApiProperty({ example: 'Salem, Tamil Nadu' })
  @IsString()
  @IsNotEmpty()
  location!: string;

  @ApiPropertyOptional({ example: 'https://salemcastings.in' })
  @IsOptional()
  @IsString()
  website?: string;

  @ApiPropertyOptional({ example: '33AAACS1234A1Z5' })
  @IsOptional()
  @IsString()
  gstin?: string;

  @ApiPropertyOptional({ example: '50-100 employees' })
  @IsOptional()
  @IsString()
  companySize?: string;

  @ApiPropertyOptional({ example: 12 })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(150)
  experienceYears?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  manufacturingCapabilities?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  exportImportCapabilities?: string;
}
