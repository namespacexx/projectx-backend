import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import {
  CurrentUser,
  type AuthUserPayload,
} from '../common/decorators/current-user.decorator';
import { CreateListingDto } from './listings.dto';
import { ListingsService } from './listings.service';

@ApiTags('B2B Marketplace Listings')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('listings')
export class ListingsController {
  constructor(private readonly listingsService: ListingsService) {}

  @Post()
  @ApiOperation({ summary: 'Create a new B2B product or service listing' })
  createListing(
    @CurrentUser() user: AuthUserPayload,
    @Body() dto: CreateListingDto,
  ) {
    return this.listingsService.createListing(user.userId, dto);
  }

  @Get()
  @ApiOperation({ summary: 'Search and filter B2B listings' })
  @ApiQuery({ name: 'q', required: false })
  @ApiQuery({ name: 'category', required: false })
  @ApiQuery({ name: 'location', required: false })
  @ApiQuery({ name: 'listingType', required: false })
  @ApiQuery({ name: 'exportOnly', required: false })
  @ApiQuery({ name: 'minPrice', required: false })
  @ApiQuery({ name: 'maxPrice', required: false })
  listListings(
    @Query('q') q?: string,
    @Query('category') category?: string,
    @Query('location') location?: string,
    @Query('listingType') listingType?: string,
    @Query('exportOnly') exportOnly?: string,
    @Query('minPrice') minPrice?: string,
    @Query('maxPrice') maxPrice?: string,
  ) {
    return this.listingsService.listListings({
      q,
      category,
      location,
      listingType,
      exportOnly: exportOnly === 'true',
      minPrice: minPrice ? Number(minPrice) : undefined,
      maxPrice: maxPrice ? Number(maxPrice) : undefined,
    });
  }

  @Get('mine')
  @ApiOperation({ summary: 'List authenticated user B2B listings' })
  myListings(@CurrentUser() user: AuthUserPayload) {
    return this.listingsService.listListings({ mineOnlyUserId: user.userId });
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get single listing detail' })
  getListingById(@Param('id', ParseUUIDPipe) id: string) {
    return this.listingsService.getListingById(id);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Delete own listing' })
  deleteListing(
    @CurrentUser() user: AuthUserPayload,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.listingsService.deleteListing(user.userId, id);
  }
}
