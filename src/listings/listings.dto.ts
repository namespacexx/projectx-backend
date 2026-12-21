import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsObject,
  IsOptional,
  IsString,
  Min,
} from 'class-validator';

export class CreateListingDto {
  @ApiProperty({ example: '40s Combed Cotton Yarn' })
  @IsString()
  @IsNotEmpty()
  title!: string;

  @ApiProperty({ example: 'Ring-spun GOTS organic yarn for knitting mills' })
  @IsString()
  @IsNotEmpty()
  description!: string;

  @ApiProperty({ example: 'Textiles & Apparel' })
  @IsString()
  @IsNotEmpty()
  category!: string;

  @ApiPropertyOptional({ enum: ['product', 'service'], default: 'product' })
  @IsOptional()
  @IsIn(['product', 'service'])
  listingType?: 'product' | 'service';

  @ApiPropertyOptional({ example: 280 })
  @IsOptional()
  @IsInt()
  @Min(0)
  priceMin?: number;

  @ApiPropertyOptional({ example: 320 })
  @IsOptional()
  @IsInt()
  @Min(0)
  priceMax?: number;

  @ApiPropertyOptional({ example: 'kg' })
  @IsOptional()
  @IsString()
  unit?: string;

  @ApiPropertyOptional({ example: '500 kg' })
  @IsOptional()
  @IsString()
  moq?: string;

  @ApiPropertyOptional({ example: '20,000 kg' })
  @IsOptional()
  @IsString()
  availableQuantity?: string;

  @ApiPropertyOptional({ example: '15 tonnes / day' })
  @IsOptional()
  @IsString()
  supplyCapacity?: string;

  @ApiPropertyOptional({ example: 'Coimbatore, Tamil Nadu' })
  @IsOptional()
  @IsString()
  location?: string;

  @ApiPropertyOptional({ default: true })
  @IsOptional()
  @IsBoolean()
  deliveryAvailable?: boolean;

  @ApiPropertyOptional({ default: false })
  @IsOptional()
  @IsBoolean()
  exportAvailable?: boolean;

  @ApiPropertyOptional({ example: { Count: '40s Ne', Grade: 'A+' } })
  @IsOptional()
  @IsObject()
  specifications?: Record<string, string>;

  @ApiPropertyOptional({ example: ['/uploads/listings/yarn.jpg'] })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  images?: string[];
}
