import {
  BadRequestException,
  ForbiddenException,
  HttpException,
  HttpStatus,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Response } from 'express';
import { AiClientService, ChatTurn } from '../ai-client/ai-client.service.js';
import { CharactersService } from '../characters/characters.service.js';
import type { Character, Conversation } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { RedisService } from '../redis/redis.service.js';
import { intimacyFrom } from './intimacy.js';

/** AI 에 넘길 최근 대화 개수 (오래된 맥락은 AI 서버의 장기 기억이 담당) */
const HISTORY_LIMIT = 30;
const HISTORY_TTL_SEC = 60 * 60 * 24;

/** 친밀도 계산용 — 내가 보낸 메시지 수 */
const USER_MESSAGE_COUNT = {
  _count: { select: { messages: { where: { role: 'user' as const } } } },
};

@Injectable()
export class ConversationsService {
  private readonly logger = new Logger(ConversationsService.name);
  private readonly rateLimitPerMin: number;

  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
    private readonly ai: AiClientService,
    private readonly characters: CharactersService,
    config: ConfigService,
  ) {
    this.rateLimitPerMin = Number(config.get('CHAT_RATE_LIMIT_PER_MIN', 20));
  }

  async list(userId: string) {
    const conversations = await this.prisma.conversation.findMany({
      where: { userId },
      orderBy: { updatedAt: 'desc' },
      include: {
        character: true,
        messages: { orderBy: { createdAt: 'desc' }, take: 1 },
        ...USER_MESSAGE_COUNT,
      },
    });
    return conversations.map(({ _count, ...c }) => ({
      ...c,
      intimacy: intimacyFrom(_count.messages),
    }));
  }

  async findOrCreate(userId: string, characterId: string) {
    const character = await this.characters.findAccessible(userId, characterId);
    const existing = await this.prisma.conversation.findFirst({
      where: { userId, characterId },
      orderBy: { updatedAt: 'desc' },
    });
    if (existing) return this.detail(userId, existing.id);

    const created = await this.prisma.conversation.create({
      data: {
        userId,
        characterId,
        messages: character.greeting
          ? { create: { role: 'assistant', content: character.greeting } }
          : undefined,
      },
    });
    return this.detail(userId, created.id);
  }

  /** 대화방 + 캐릭터 + 친밀도 */
  async detail(userId: string, id: string) {
    const conversation = await this.prisma.conversation.findUnique({
      where: { id },
      include: { character: true, ...USER_MESSAGE_COUNT },
    });
    if (!conversation) throw new NotFoundException();
    if (conversation.userId !== userId) throw new ForbiddenException();
    const { _count, ...rest } = conversation;
    return { ...rest, intimacy: intimacyFrom(_count.messages) };
  }

  async get(userId: string, id: string) {
    const conversation = await this.prisma.conversation.findUnique({
      where: { id },
      include: { character: true },
    });
    if (!conversation) throw new NotFoundException();
    if (conversation.userId !== userId) throw new ForbiddenException();
    return conversation;
  }

  async listMessages(userId: string, id: string, before?: string, limit = 50) {
    await this.get(userId, id);
    const cursor = before
      ? await this.prisma.message.findUnique({ where: { id: before } })
      : null;
    const messages = await this.prisma.message.findMany({
      where: {
        conversationId: id,
        ...(cursor ? { createdAt: { lt: cursor.createdAt } } : {}),
      },
      orderBy: { createdAt: 'desc' },
      take: limit,
    });
    return messages.reverse();
  }

  async reset(userId: string, id: string) {
    const conversation = await this.get(userId, id);
    await this.prisma.$transaction([
      this.prisma.message.deleteMany({ where: { conversationId: id } }),
      ...(conversation.character.greeting
        ? [
            this.prisma.message.create({
              data: {
                conversationId: id,
                role: 'assistant',
                content: conversation.character.greeting,
              },
            }),
          ]
        : []),
    ]);
    await this.redis.client.del(this.historyKey(id));
  }

  /** 사용자 메시지를 저장하고 AI 응답을 SSE 로 스트리밍한 뒤 저장한다 */
  async streamReply(userId: string, id: string, content: string, res: Response) {
    await this.checkRateLimit(userId);

    const conversation = await this.get(userId, id);
    const history = await this.recentHistory(id);

    const userMessage = await this.prisma.message.create({
      data: { conversationId: id, role: 'user', content },
    });
    await this.appendHistory(id, { role: 'user', content });

    const send = this.openStream(res);
    send({ type: 'user_message', message: userMessage });
    await this.relayReply(userId, conversation, history, content, res, send);
  }

  /** 마지막 내 메시지에 대한 답장을 다시 받는다 (이전 시도가 실패·중단된 경우) */
  async retryReply(userId: string, id: string, res: Response) {
    await this.checkRateLimit(userId);

    const conversation = await this.get(userId, id);
    const rows = await this.prisma.message.findMany({
      where: { conversationId: id },
      orderBy: { createdAt: 'desc' },
      take: HISTORY_LIMIT + 1,
      select: { role: true, content: true },
    });
    const [last, ...earlier] = rows;
    if (last?.role !== 'user') {
      throw new BadRequestException('다시 받을 답장이 없어요.');
    }

    const send = this.openStream(res);
    await this.relayReply(
      userId,
      conversation,
      earlier.reverse() as ChatTurn[],
      last.content,
      res,
      send,
    );
  }

  private async checkRateLimit(userId: string) {
    const minute = Math.floor(Date.now() / 60_000);
    const allowed = await this.redis.hitRateLimit(
      `rl:chat:${userId}:${minute}`,
      this.rateLimitPerMin,
      60,
    );
    if (!allowed) {
      throw new HttpException('잠시 후 다시 시도해주세요.', HttpStatus.TOO_MANY_REQUESTS);
    }
  }

  private openStream(res: Response) {
    res.writeHead(200, {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
      'X-Accel-Buffering': 'no',
    });
    return (event: object) => res.write(`data: ${JSON.stringify(event)}\n\n`);
  }

  /** AI 서버 응답을 그대로 중계하고, 끝나면 assistant 메시지로 저장 */
  private async relayReply(
    userId: string,
    conversation: Conversation & { character: Character },
    history: ChatTurn[],
    message: string,
    res: Response,
    send: (event: object) => void,
  ) {
    const id = conversation.id;
    const [user, userMessageCount] = await Promise.all([
      this.prisma.user.findUniqueOrThrow({ where: { id: userId } }),
      this.prisma.message.count({ where: { conversationId: id, role: 'user' } }),
    ]);

    const abort = new AbortController();
    res.on('close', () => abort.abort());

    let reply = '';
    try {
      for await (const event of this.ai.streamChat(
        {
          userId,
          userNickname: user.nickname,
          character: {
            id: conversation.character.id,
            name: conversation.character.name,
            persona: conversation.character.persona,
            greeting: conversation.character.greeting,
          },
          intimacyLevel: intimacyFrom(userMessageCount).level,
          history,
          message,
        },
        abort.signal,
      )) {
        if (event.type === 'delta') {
          reply += event.text;
          send(event);
        } else if (event.type === 'error') {
          send(event);
        }
      }
    } catch (err) {
      if (!abort.signal.aborted) {
        this.logger.error(err);
        send({ type: 'error', message: 'AI 응답 중 오류가 발생했어요.' });
      }
    }

    // 클라이언트가 중간에 끊어도 받은 만큼은 저장
    if (reply.trim()) {
      const saved = await this.prisma.message.create({
        data: { conversationId: id, role: 'assistant', content: reply },
      });
      await this.appendHistory(id, { role: 'assistant', content: reply });
      const updated = await this.prisma.conversation.update({
        where: { id },
        data: { updatedAt: new Date() },
        include: USER_MESSAGE_COUNT,
      });
      if (!res.writableEnded) {
        send({ type: 'done', message: saved, intimacy: intimacyFrom(updated._count.messages) });
      }
    }
    if (!res.writableEnded) res.end();
  }

  /** Redis 에 캐싱된 최근 대화. 없으면 DB 에서 채운다 */
  private async recentHistory(id: string): Promise<ChatTurn[]> {
    const key = this.historyKey(id);
    const cached = await this.redis.client.lrange(key, 0, -1);
    if (cached.length) return cached.map((item) => JSON.parse(item));

    const rows = await this.prisma.message.findMany({
      where: { conversationId: id },
      orderBy: { createdAt: 'desc' },
      take: HISTORY_LIMIT,
      select: { role: true, content: true },
    });
    const turns = rows.reverse() as ChatTurn[];
    if (turns.length) {
      await this.redis.client
        .multi()
        .rpush(key, ...turns.map((t) => JSON.stringify(t)))
        .expire(key, HISTORY_TTL_SEC)
        .exec();
    }
    return turns;
  }

  private async appendHistory(id: string, turn: ChatTurn) {
    const key = this.historyKey(id);
    // 캐시가 없을 땐 건드리지 않음 — 다음 조회 때 DB 에서 통째로 채움
    await this.redis.client
      .multi()
      .rpushx(key, JSON.stringify(turn))
      .ltrim(key, -HISTORY_LIMIT, -1)
      .expire(key, HISTORY_TTL_SEC)
      .exec();
  }

  private historyKey(id: string) {
    return `conv:${id}:recent`;
  }
}
