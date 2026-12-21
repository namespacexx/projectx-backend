import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import {
  CurrentUser,
  type AuthUserPayload,
} from '../common/decorators/current-user.decorator';
import { CreateEnquiryDto, UpdateEnquiryStatusDto } from './enquiries.dto';
import { EnquiriesService } from './enquiries.service';

@ApiTags('Enquiries')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('enquiries')
export class EnquiriesController {
  constructor(private readonly enquiriesService: EnquiriesService) {}

  @Post()
  @ApiOperation({ summary: 'Submit a buyer enquiry on a listing or company' })
  createEnquiry(
    @CurrentUser() user: AuthUserPayload,
    @Body() dto: CreateEnquiryDto,
  ) {
    return this.enquiriesService.createEnquiry(user.userId, dto);
  }

  @Get()
  @ApiOperation({ summary: 'Get received and sent enquiries for current user' })
  getMyEnquiries(@CurrentUser() user: AuthUserPayload) {
    return this.enquiriesService.getMyEnquiries(user.userId);
  }

  @Patch(':id/status')
  @ApiOperation({ summary: 'Update enquiry status and optional seller reply' })
  updateStatus(
    @CurrentUser() user: AuthUserPayload,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateEnquiryStatusDto,
  ) {
    return this.enquiriesService.updateStatus(user.userId, id, dto);
  }
}
