import {
  Body,
  Controller,
  Get,
  Inject,
  Logger,
  NotFoundException,
  Param,
  Post,
  Query,
  Res,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Response } from 'express';
import { SocialProvider } from '../../generated/prisma/enums.js';
import { AuthService } from '../auth.service.js';
import { OAUTH_PROVIDERS, OAuthProvider } from './oauth-provider.js';

type CallbackInput = Record<string, string | undefined>;

/**
 * 소셜 로그인 공통 흐름: /auth/:provider → 제공자 동의 화면 → /auth/:provider/callback
 * → 프론트 /auth/callback?code=<일회용 코드> (실패 시 /login?error=<사유>&provider=<이름>)
 *
 * `/auth/:provider` 가 `/auth/me` 같은 고정 경로를 가로채지 않도록
 * auth.module.ts 에서 AuthController 뒤에 등록한다.
 */
@Controller('auth')
export class SocialAuthController {
  private readonly logger = new Logger(SocialAuthController.name);
  private readonly providers: Map<string, OAuthProvider>;
  private readonly apiPublicUrl: string;
  private readonly frontendUrl: string;

  constructor(
    private readonly auth: AuthService,
    @Inject(OAUTH_PROVIDERS) providers: OAuthProvider[],
    config: ConfigService,
  ) {
    this.providers = new Map(providers.map((p) => [p.name, p]));
    this.apiPublicUrl = config.get<string>('API_PUBLIC_URL', 'http://localhost:4000');
    this.frontendUrl = config.get<string>('FRONTEND_URL', 'http://localhost:3000');
  }

  /** 제공자 동의 화면으로 보낸다 */
  @Get(':provider')
  async start(@Param('provider') name: string, @Res() res: Response) {
    const provider = this.resolve(name);
    if (!provider?.enabled) return this.fail(res, name, 'not_configured');

    const state = await this.auth.createOAuthState(provider.name);
    res.redirect(provider.authorizeUrl({ state, redirectUri: this.redirectUri(provider) }));
  }

  @Get(':provider/callback')
  callbackGet(@Param('provider') name: string, @Query() query: CallbackInput, @Res() res: Response) {
    return this.callback(name, query, res);
  }

  /** Apple 은 response_mode=form_post 로 결과를 POST 한다 */
  @Post(':provider/callback')
  callbackPost(@Param('provider') name: string, @Body() body: CallbackInput, @Res() res: Response) {
    return this.callback(name, body, res);
  }

  private async callback(name: string, input: CallbackInput, res: Response) {
    const provider = this.resolve(name);
    if (!provider?.enabled) return this.fail(res, name, 'not_configured');
    // 사용자가 동의 화면에서 취소한 경우
    if (input.error) return this.fail(res, name, 'cancelled');

    const { code, state } = input;
    if (!code || !state || !(await this.auth.consumeOAuthState(provider.name, state))) {
      return this.fail(res, name, 'invalid');
    }
    try {
      const profile = await provider.fetchProfile({ ...input, code }, this.redirectUri(provider));
      const loginCode = await this.auth.createLoginCode(
        await this.auth.loginWithSocial(provider.name, profile),
      );
      res.redirect(`${this.frontendUrl}/auth/callback?code=${loginCode}`);
    } catch (err) {
      this.logger.error(err);
      this.fail(res, name, 'failed');
    }
  }

  /** 알려진 제공자(SocialProvider)인데 아직 구현이 없으면 undefined, 모르는 이름이면 404 */
  private resolve(name: string) {
    if (!Object.hasOwn(SocialProvider, name)) throw new NotFoundException();
    return this.providers.get(name);
  }

  /** 각 제공자 콘솔에 등록해야 하는 Redirect URI */
  private redirectUri(provider: OAuthProvider) {
    return `${this.apiPublicUrl}/auth/${provider.name}/callback`;
  }

  private fail(res: Response, provider: string, reason: string) {
    const params = new URLSearchParams({ error: reason, provider });
    res.redirect(`${this.frontendUrl}/login?${params}`);
  }
}
