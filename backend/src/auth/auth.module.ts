import { Global, Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtModule } from '@nestjs/jwt';
import { AuthController } from './auth.controller.js';
import { AuthService } from './auth.service.js';
import { JwtAuthGuard } from './jwt-auth.guard.js';
import { KakaoProvider } from './social/kakao.provider.js';
import { OAUTH_PROVIDERS, OAuthProvider } from './social/oauth-provider.js';
import { SocialAuthController } from './social/social-auth.controller.js';

// 소셜 로그인 제공자 — Google, Apple 을 붙일 땐 클래스를 만들어 여기에 추가
const SOCIAL_PROVIDER_CLASSES = [KakaoProvider];

@Global()
@Module({
  imports: [
    JwtModule.registerAsync({
      global: true,
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        secret: config.getOrThrow('JWT_SECRET'),
        signOptions: { expiresIn: config.get('JWT_EXPIRES_IN', '7d') },
      }),
    }),
  ],
  // SocialAuthController 의 `/auth/:provider` 가 `/auth/me` 등을 가로채지 않도록 뒤에 둔다
  controllers: [AuthController, SocialAuthController],
  providers: [
    AuthService,
    JwtAuthGuard,
    ...SOCIAL_PROVIDER_CLASSES,
    {
      provide: OAUTH_PROVIDERS,
      inject: SOCIAL_PROVIDER_CLASSES,
      useFactory: (...providers: OAuthProvider[]) => providers,
    },
  ],
  exports: [JwtAuthGuard],
})
export class AuthModule {}
