import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsNotEmpty, IsOptional, IsString, IsUUID } from 'class-validator';

export class CreateEnquiryDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  listingId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  companyId?: string;

  @ApiProperty({ example: 'Bulk order enquiry for 40s Combed Yarn' })
  @IsString()
  @IsNotEmpty()
  subject!: string;

  @ApiProperty({ example: 'Please share ex-mill pricing for 2,000 kg delivery to Tiruppur.' })
  @IsString()
  @IsNotEmpty()
  message!: string;

  @ApiPropertyOptional({ example: '2,000 kg' })
  @IsOptional()
  @IsString()
  requiredQuantity?: string;

  @ApiPropertyOptional({ example: 'Tiruppur, Tamil Nadu' })
  @IsOptional()
  @IsString()
  deliveryLocation?: string;
}

export class UpdateEnquiryStatusDto {
  @ApiProperty({ enum: ['pending', 'responded', 'negotiation', 'closed'] })
  @IsIn(['pending', 'responded', 'negotiation', 'closed'])
  status!: 'pending' | 'responded' | 'negotiation' | 'closed';

  @ApiPropertyOptional({ example: 'We can supply at INR 295/kg ex-Coimbatore.' })
  @IsOptional()
  @IsString()
  sellerReply?: string;
}
