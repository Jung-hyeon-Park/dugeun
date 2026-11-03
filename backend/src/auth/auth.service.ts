import {
  ConflictException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcryptjs';
import { randomBytes } from 'node:crypto';
import { SocialProvider } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { RedisService } from '../redis/redis.service.js';
import { LoginDto, RegisterDto } from './auth.dto.js';
import { SocialProfile } from './social/oauth-provider.js';

const OAUTH_STATE_TTL_SEC = 600;
const LOGIN_CODE_TTL_SEC = 60;

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
    private readonly redis: RedisService,
  ) {}

  async register(dto: RegisterDto) {
    const exists = await this.prisma.user.findUnique({
      where: { email: dto.email },
    });
    if (exists) throw new ConflictException('이미 가입된 이메일입니다.');

    const user = await this.prisma.user.create({
      data: {
        email: dto.email,
        nickname: dto.nickname,
        passwordHash: await bcrypt.hash(dto.password, 10),
      },
    });
    return this.issueToken(user);
  }

  async login(dto: LoginDto) {
    const user = await this.prisma.user.findUnique({
      where: { email: dto.email },
    });
    // 소셜 로그인으로만 가입한 계정은 비밀번호가 없음
    if (
      !user?.passwordHash ||
      !(await bcrypt.compare(dto.password, user.passwordHash))
    ) {
      throw new UnauthorizedException('이메일 또는 비밀번호가 올바르지 않습니다.');
    }
    return this.issueToken(user);
  }

  me(userId: string) {
    return this.prisma.user.findUniqueOrThrow({
      where: { id: userId },
      select: { id: true, email: true, nickname: true, createdAt: true },
    });
  }

  /** OAuth state — CSRF 방지용으로 Redis 에 잠깐 보관 */
  async createOAuthState(provider: SocialProvider) {
    const state = randomBytes(16).toString('hex');
    await this.redis.client.set(`oauth:state:${state}`, provider, 'EX', OAUTH_STATE_TTL_SEC);
    return state;
  }

  async consumeOAuthState(provider: SocialProvider, state: string) {
    return (await this.redis.client.getdel(`oauth:state:${state}`)) === provider;
  }

  /**
   * 소셜 계정으로 로그인. 처음이면 가입시키고,
   * 제공자가 인증한 이메일이 기존 회원과 같으면 그 계정에 연결한다.
   */
  async loginWithSocial(provider: SocialProvider, profile: SocialProfile) {
    const linked = await this.prisma.socialAccount.findUnique({
      where: {
        provider_providerUserId: { provider, providerUserId: profile.providerUserId },
      },
      include: { user: true },
    });
    if (linked) return this.issueToken(linked.user);

    const existing = profile.verifiedEmail
      ? await this.prisma.user.findUnique({ where: { email: profile.verifiedEmail } })
      : null;

    const user = existing
      ? await this.prisma.user.update({
          where: { id: existing.id },
          data: {
            socialAccounts: {
              create: { provider, providerUserId: profile.providerUserId },
            },
          },
        })
      : await this.prisma.user.create({
          data: {
            email: profile.verifiedEmail,
            nickname: profile.nickname,
            socialAccounts: {
              create: { provider, providerUserId: profile.providerUserId },
            },
          },
        });
    return this.issueToken(user);
  }

  /** JWT 를 URL 에 싣지 않도록, 프론트로는 1분짜리 일회용 코드만 넘긴다 */
  async createLoginCode(result: Awaited<ReturnType<AuthService['issueToken']>>) {
    const code = randomBytes(24).toString('hex');
    await this.redis.client.set(
      `auth:code:${code}`,
      JSON.stringify(result),
      'EX',
      LOGIN_CODE_TTL_SEC,
    );
    return code;
  }

  async exchangeLoginCode(code: string) {
    const raw = await this.redis.client.getdel(`auth:code:${code}`);
    if (!raw) throw new UnauthorizedException('로그인 시간이 지났어요. 다시 시도해 주세요.');
    return JSON.parse(raw) as Awaited<ReturnType<AuthService['issueToken']>>;
  }

  private async issueToken(user: { id: string; email: string | null; nickname: string }) {
    const accessToken = await this.jwt.signAsync({
      sub: user.id,
      email: user.email,
    });
    return {
      accessToken,
      user: { id: user.id, email: user.email, nickname: user.nickname },
    };
  }
}
