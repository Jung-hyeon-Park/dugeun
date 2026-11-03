import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { RedisService } from '../redis/redis.service.js';
import { UpdateMeDto } from './users.dto.js';

const DAY_MS = 24 * 60 * 60 * 1000;

@Injectable()
export class UsersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
  ) {}

  /** 마이 · 계정 관리 화면용 — 로그인 수단과 만든 캐릭터 수 포함 */
  async profile(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        email: true,
        nickname: true,
        passwordHash: true,
        createdAt: true,
        socialAccounts: { select: { provider: true }, orderBy: { createdAt: 'asc' } },
        _count: { select: { characters: true } },
      },
    });
    // 탈퇴한 계정의 토큰 — 프론트가 로그아웃하도록 401
    if (!user) throw new UnauthorizedException();
    return {
      id: user.id,
      email: user.email,
      nickname: user.nickname,
      createdAt: user.createdAt,
      providers: [
        ...user.socialAccounts.map((s) => s.provider),
        ...(user.passwordHash ? ['email' as const] : []),
      ],
      characterCount: user._count.characters,
    };
  }

  async update(userId: string, dto: UpdateMeDto) {
    const { count } = await this.prisma.user.updateMany({
      where: { id: userId },
      data: { nickname: dto.nickname.trim() },
    });
    if (!count) throw new UnauthorizedException();
    return this.profile(userId);
  }

  async withdraw(userId: string, reason?: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { createdAt: true, conversations: { select: { id: true } } },
    });
    if (!user) throw new UnauthorizedException();
    await this.prisma.$transaction([
      this.prisma.userWithdrawal.create({
        data: {
          reason: reason?.trim() || null,
          daysUsed: Math.floor((Date.now() - user.createdAt.getTime()) / DAY_MS),
        },
      }),
      // 캐릭터·대화·메시지·기억·소셜 연결은 onDelete: Cascade 로 함께 삭제
      this.prisma.user.delete({ where: { id: userId } }),
    ]);
    if (user.conversations.length) {
      await this.redis.client.del(...user.conversations.map((c) => `conv:${c.id}:recent`));
    }
  }
}
