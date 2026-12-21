import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, IsUUID } from 'class-validator';

export class SendConnectionDto {
  @ApiProperty()
  @IsUUID()
  recipientId!: string;

  @ApiPropertyOptional({ example: 'Interested in connecting for B2B sourcing' })
  @IsOptional()
  @IsString()
  note?: string;
}
