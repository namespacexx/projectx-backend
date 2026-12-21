import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import {
  CurrentUser,
  type AuthUserPayload,
} from '../common/decorators/current-user.decorator';
import { UpsertCompanyDto } from './businesses.dto';
import { BusinessesService } from './businesses.service';

@ApiTags('Businesses')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('businesses')
export class BusinessesController {
  constructor(private readonly businessesService: BusinessesService) {}

  @Put('my-company')
  @ApiOperation({ summary: 'Create or update the authenticated user company profile' })
  upsertMyCompany(
    @CurrentUser() user: AuthUserPayload,
    @Body() dto: UpsertCompanyDto,
  ) {
    return this.businessesService.upsertMyCompany(user.userId, dto);
  }

  @Post('my-company/request-verification')
  @ApiOperation({ summary: 'Submit company profile for business verification' })
  requestVerification(@CurrentUser() user: AuthUserPayload) {
    return this.businessesService.requestVerification(user.userId);
  }

  @Get()
  @ApiOperation({ summary: 'List or filter business profiles' })
  @ApiQuery({ name: 'q', required: false })
  @ApiQuery({ name: 'industry', required: false })
  @ApiQuery({ name: 'location', required: false })
  listCompanies(
    @Query('q') q?: string,
    @Query('industry') industry?: string,
    @Query('location') location?: string,
  ) {
    return this.businessesService.listCompanies({ q, industry, location });
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get detailed company profile with owner and listings' })
  getCompanyById(@Param('id', ParseUUIDPipe) id: string) {
    return this.businessesService.getCompanyById(id);
  }
}
