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
import { SendMessageDto, StartConversationDto } from './messages.dto';
import { MessagesService } from './messages.service';

@ApiTags('Messaging')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('messages')
export class MessagesController {
  constructor(private readonly messagesService: MessagesService) {}

  @Get('conversations')
  @ApiOperation({ summary: 'List all 1-to-1 conversations for authenticated user' })
  listConversations(@CurrentUser() user: AuthUserPayload) {
    return this.messagesService.listConversations(user.userId);
  }

  @Post('conversations')
  @ApiOperation({ summary: 'Start or fetch a 1-to-1 conversation with another user' })
  startConversation(
    @CurrentUser() user: AuthUserPayload,
    @Body() dto: StartConversationDto,
  ) {
    return this.messagesService.startOrGetConversation(user.userId, dto);
  }

  @Get('conversations/:id')
  @ApiOperation({ summary: 'Fetch messages in a conversation and mark incoming read' })
  getMessages(
    @CurrentUser() user: AuthUserPayload,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.messagesService.getConversationMessages(user.userId, id);
  }

  @Post('conversations/:id')
  @ApiOperation({ summary: 'Send a 1-to-1 message in a conversation' })
  sendMessage(
    @CurrentUser() user: AuthUserPayload,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: SendMessageDto,
  ) {
    return this.messagesService.sendMessage(user.userId, id, dto);
  }
}
