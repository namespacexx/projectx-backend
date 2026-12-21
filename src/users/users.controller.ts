import { Body, Controller, Get, Param, ParseUUIDPipe, Put, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import {
  CurrentUser,
  type AuthUserPayload,
} from '../common/decorators/current-user.decorator';
import { CompleteOnboardingDto, UpdatePersonalProfileDto } from './users.dto';
import { UsersService } from './users.service';

@ApiTags('Users & Profiles')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('users')
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Put('onboarding')
  @ApiOperation({ summary: 'Save onboarding roles, industry, location, and business stage' })
  completeOnboarding(
    @CurrentUser() user: AuthUserPayload,
    @Body() dto: CompleteOnboardingDto,
  ) {
    return this.usersService.completeOnboarding(user.userId, dto);
  }

  @Put('profile')
  @ApiOperation({ summary: 'Update personal professional profile' })
  updateProfile(
    @CurrentUser() user: AuthUserPayload,
    @Body() dto: UpdatePersonalProfileDto,
  ) {
    return this.usersService.updatePersonalProfile(user.userId, dto);
  }

  @Get(':id')
  @ApiOperation({ summary: 'View public personal & company profile with connection status' })
  getPublicProfile(
    @CurrentUser() user: AuthUserPayload,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.usersService.getPublicProfile(user.userId, id);
  }
}
