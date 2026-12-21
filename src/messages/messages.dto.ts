import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsNotEmpty, IsOptional, IsString, IsUUID } from 'class-validator';

export class StartConversationDto {
  @ApiProperty()
  @IsUUID()
  peerUserId!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  enquiryId?: string;
}

export class SendMessageDto {
  @ApiProperty({ example: 'Hi, can you share your MOQ pricing for Coimbatore delivery?' })
  @IsString()
  @IsNotEmpty()
  body!: string;
}
