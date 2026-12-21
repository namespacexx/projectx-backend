import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import {
  CurrentUser,
  type AuthUserPayload,
} from '../common/decorators/current-user.decorator';
import { SendConnectionDto } from './connections.dto';
import { ConnectionsService } from './connections.service';

@ApiTags('Connections')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('connections')
export class ConnectionsController {
  constructor(private readonly connectionsService: ConnectionsService) {}

  @Get()
  @ApiOperation({ summary: 'List accepted connections and pending requests' })
  getMyNetwork(@CurrentUser() user: AuthUserPayload) {
    return this.connectionsService.getMyNetwork(user.userId);
  }

  @Post('request')
  @ApiOperation({ summary: 'Send a business connection request' })
  sendRequest(
    @CurrentUser() user: AuthUserPayload,
    @Body() dto: SendConnectionDto,
  ) {
    return this.connectionsService.sendRequest(user.userId, dto);
  }

  @Post(':id/accept')
  @ApiOperation({ summary: 'Accept a connection request' })
  accept(
    @CurrentUser() user: AuthUserPayload,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.connectionsService.respondToRequest(user.userId, id, 'accepted');
  }

  @Post(':id/reject')
  @ApiOperation({ summary: 'Reject a connection request' })
  reject(
    @CurrentUser() user: AuthUserPayload,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.connectionsService.respondToRequest(user.userId, id, 'rejected');
  }
}
