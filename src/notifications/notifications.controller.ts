import { Body, Controller, Delete, Get, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiProperty, ApiPropertyOptional, ApiTags } from '@nestjs/swagger';
import { IsIn, IsNotEmpty, IsOptional, IsString } from 'class-validator';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import {
  CurrentUser,
  type AuthUserPayload,
} from '../common/decorators/current-user.decorator';
import { NotificationsService } from './notifications.service';

class RegisterDeviceTokenDto {
  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  token!: string;

  @ApiPropertyOptional({ enum: ['android', 'ios', 'web'], default: 'android' })
  @IsOptional()
  @IsIn(['android', 'ios', 'web'])
  platform?: 'android' | 'ios' | 'web';
}

@ApiTags('Notifications')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('notifications')
export class NotificationsController {
  constructor(private readonly notificationsService: NotificationsService) {}

  @Get()
  @ApiOperation({ summary: 'List notifications and unread count for authenticated user' })
  list(@CurrentUser() user: AuthUserPayload) {
    return this.notificationsService.listForUser(user.userId);
  }

  @Post('read-all')
  @ApiOperation({ summary: 'Mark all notifications as read' })
  markAllRead(@CurrentUser() user: AuthUserPayload) {
    return this.notificationsService.markAllRead(user.userId);
  }

  @Post('device-token')
  @ApiOperation({ summary: 'Register FCM device push token' })
  registerDeviceToken(
    @CurrentUser() user: AuthUserPayload,
    @Body() dto: RegisterDeviceTokenDto,
  ) {
    return this.notificationsService.registerDeviceToken(
      user.userId,
      dto.token,
      dto.platform ?? 'android',
    );
  }

  @Delete('device-token')
  @ApiOperation({ summary: 'Remove FCM device push token on sign out' })
  removeDeviceToken(
    @CurrentUser() user: AuthUserPayload,
    @Body() dto: RegisterDeviceTokenDto,
  ) {
    return this.notificationsService.removeDeviceToken(user.userId, dto.token);
  }
}
