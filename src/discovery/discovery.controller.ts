import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import {
  CurrentUser,
  type AuthUserPayload,
} from '../common/decorators/current-user.decorator';
import { DiscoveryService } from './discovery.service';

@ApiTags('Home & Discovery')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('discovery')
export class DiscoveryController {
  constructor(private readonly discoveryService: DiscoveryService) {}

  @Get('home')
  @ApiOperation({ summary: 'Fetch personalized business home dashboard' })
  getHome(@CurrentUser() user: AuthUserPayload) {
    return this.discoveryService.getHomeDashboard(user.userId);
  }

  @Get('search')
  @ApiOperation({ summary: 'Unified search across professionals, businesses, and listings' })
  @ApiQuery({ name: 'q', required: false })
  @ApiQuery({ name: 'role', required: false })
  @ApiQuery({ name: 'industry', required: false })
  @ApiQuery({ name: 'location', required: false })
  search(
    @CurrentUser() user: AuthUserPayload,
    @Query('q') q?: string,
    @Query('role') role?: string,
    @Query('industry') industry?: string,
    @Query('location') location?: string,
  ) {
    return this.discoveryService.searchEcosystem(user.userId, {
      q,
      role,
      industry,
      location,
    });
  }
}
