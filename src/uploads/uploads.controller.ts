import {
  BadRequestException,
  Body,
  Controller,
  Post,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBearerAuth, ApiConsumes, ApiOperation, ApiProperty, ApiPropertyOptional, ApiTags } from '@nestjs/swagger';
import { IsOptional, IsString } from 'class-validator';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { UploadsService } from './uploads.service';

class Base64UploadDto {
  @ApiProperty()
  @IsString()
  base64Data!: string;

  @ApiPropertyOptional({ example: 'avatar.png' })
  @IsOptional()
  @IsString()
  fileName?: string;

  @ApiPropertyOptional({ example: 'avatars' })
  @IsOptional()
  @IsString()
  folder?: string;
}

interface MultipartImageFile {
  originalname: string;
  mimetype: string;
  buffer: Buffer;
}

@ApiTags('Uploads')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('uploads')
export class UploadsController {
  constructor(private readonly uploadsService: UploadsService) {}

  @Post('image')
  @ApiConsumes('multipart/form-data')
  @ApiOperation({ summary: 'Upload an image (multipart form-data)' })
  @UseInterceptors(FileInterceptor('file'))
  uploadMultipart(
    @UploadedFile() file: MultipartImageFile | undefined,
    @Body('folder') folder?: string,
  ) {
    if (!file) {
      throw new BadRequestException('Image file field "file" is required');
    }
    return this.uploadsService.uploadImage(
      {
        originalname: file.originalname,
        mimetype: file.mimetype,
        buffer: file.buffer,
      },
      folder,
    );
  }

  @Post('image/base64')
  @ApiOperation({ summary: 'Upload a base64-encoded image' })
  uploadBase64(@Body() dto: Base64UploadDto) {
    const cleaned = dto.base64Data.replace(/^data:image\/\w+;base64,/, '');
    const buffer = Buffer.from(cleaned, 'base64');
    return this.uploadsService.uploadImage(
      {
        originalname: dto.fileName ?? 'image.png',
        buffer,
      },
      dto.folder,
    );
  }
}
