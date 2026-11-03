import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Res,
  UseGuards,
} from '@nestjs/common';
import type { Response } from 'express';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { AuthUser, CurrentUser } from '../common/current-user.decorator.js';
import {
  CreateConversationDto,
  ListMessagesQuery,
  SendMessageDto,
} from './conversations.dto.js';
import { ConversationsService } from './conversations.service.js';

@Controller('conversations')
@UseGuards(JwtAuthGuard)
export class ConversationsController {
  constructor(private readonly conversations: ConversationsService) {}

  @Get()
  list(@CurrentUser() user: AuthUser) {
    return this.conversations.list(user.id);
  }

  /** 캐릭터와의 대화방. 이미 있으면 그 대화방을 돌려준다 (캐릭터당 하나) */
  @Post()
  create(@CurrentUser() user: AuthUser, @Body() dto: CreateConversationDto) {
    return this.conversations.findOrCreate(user.id, dto.characterId);
  }

  @Get(':id')
  get(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.conversations.detail(user.id, id);
  }

  @Get(':id/messages')
  messages(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Query() query: ListMessagesQuery,
  ) {
    return this.conversations.listMessages(user.id, id, query.before, query.limit);
  }

  /** 대화 기록 초기화 — 메시지를 모두 지우고 첫인사부터 다시 시작 (기억은 유지) */
  @Delete(':id/messages')
  @HttpCode(204)
  reset(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.conversations.reset(user.id, id);
  }

  /** SSE 스트리밍 응답 (text/event-stream) */
  @Post(':id/messages')
  send(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: SendMessageDto,
    @Res() res: Response,
  ) {
    return this.conversations.streamReply(user.id, id, dto.content, res);
  }

  /** 답장 다시 받기 — 마지막 내 메시지에 답장이 없을 때 (AI 오류·지연 후) */
  @Post(':id/reply')
  retry(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Res() res: Response,
  ) {
    return this.conversations.retryReply(user.id, id, res);
  }
}
