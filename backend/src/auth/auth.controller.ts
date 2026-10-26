import {
  Body,
  Controller,
  Get,
  Logger,
  Post,
  Query,
  Res,
  UseGuards,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Response } from 'express';
import { AuthUser, CurrentUser } from '../common/current-user.decorator.js';
import { ExchangeCodeDto, LoginDto, RegisterDto } from './auth.dto.js';
import { AuthService } from './auth.service.js';
import { JwtAuthGuard } from './jwt-auth.guard.js';
import { KakaoService } from './kakao.service.js';

@Controller('auth')
export class AuthController {
  private readonly logger = new Logger(AuthController.name);
  private readonly frontendUrl: string;

  constructor(
    private readonly auth: AuthService,
    private readonly kakao: KakaoService,
    config: ConfigService,
  ) {
    this.frontendUrl = config.get<string>('FRONTEND_URL', 'http://localhost:3000');
  }

  @Post('register')
  register(@Body() dto: RegisterDto) {
    return this.auth.register(dto);
  }

  @Post('login')
  login(@Body() dto: LoginDto) {
    return this.auth.login(dto);
  }

  @Get('me')
  @UseGuards(JwtAuthGuard)
  me(@CurrentUser() user: AuthUser) {
    return this.auth.me(user.id);
  }

  /** 카카오 동의 화면으로 보낸다 */
  @Get('kakao')
  async kakaoLogin(@Res() res: Response) {
    if (!this.kakao.enabled) return this.failToFrontend(res, 'kakao_not_configured');
    const state = await this.auth.createOAuthState('kakao');
    res.redirect(this.kakao.authorizeUrl(state));
  }

  /** 카카오가 인가 코드와 함께 돌려보내는 곳 (Redirect URI) */
  @Get('kakao/callback')
  async kakaoCallback(
    @Query('code') code: string | undefined,
    @Query('state') state: string | undefined,
    @Query('error') error: string | undefined,
    @Res() res: Response,
  ) {
    // 사용자가 동의 화면에서 취소한 경우
    if (error) return this.failToFrontend(res, 'kakao_cancelled');
    if (!code || !state || !(await this.auth.consumeOAuthState('kakao', state))) {
      return this.failToFrontend(res, 'kakao_invalid');
    }
    try {
      const profile = await this.kakao.fetchProfile(code);
      const loginCode = await this.auth.createLoginCode(
        await this.auth.loginWithSocial('kakao', profile),
      );
      res.redirect(`${this.frontendUrl}/auth/callback?code=${loginCode}`);
    } catch (err) {
      this.logger.error(err);
      this.failToFrontend(res, 'kakao_failed');
    }
  }

  /** 소셜 로그인 후 받은 일회용 코드를 액세스 토큰으로 바꾼다 */
  @Post('exchange')
  exchange(@Body() dto: ExchangeCodeDto) {
    return this.auth.exchangeLoginCode(dto.code);
  }

  private failToFrontend(res: Response, reason: string) {
    res.redirect(`${this.frontendUrl}/login?error=${reason}`);
  }
}
