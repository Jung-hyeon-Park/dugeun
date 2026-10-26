import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

export interface SocialProfile {
  providerUserId: string;
  nickname: string;
  /** 제공자가 인증한 이메일만 담는다 */
  verifiedEmail: string | null;
}

interface KakaoUser {
  id: number;
  properties?: { nickname?: string };
  kakao_account?: {
    profile?: { nickname?: string };
    email?: string;
    is_email_valid?: boolean;
    is_email_verified?: boolean;
  };
}

/** 카카오 로그인 REST API (https://developers.kakao.com/docs/latest/ko/kakaologin/rest-api) */
@Injectable()
export class KakaoService {
  private readonly clientId: string;
  private readonly clientSecret: string;
  private readonly redirectUri: string;

  constructor(config: ConfigService) {
    this.clientId = config.get<string>('KAKAO_REST_API_KEY', '');
    this.clientSecret = config.get<string>('KAKAO_CLIENT_SECRET', '');
    this.redirectUri = config.get<string>(
      'KAKAO_REDIRECT_URI',
      'http://localhost:4000/auth/kakao/callback',
    );
  }

  get enabled() {
    return Boolean(this.clientId);
  }

  authorizeUrl(state: string) {
    const params = new URLSearchParams({
      client_id: this.clientId,
      redirect_uri: this.redirectUri,
      response_type: 'code',
      state,
    });
    return `https://kauth.kakao.com/oauth/authorize?${params}`;
  }

  /** 인가 코드 → 카카오 액세스 토큰 → 사용자 정보 */
  async fetchProfile(code: string): Promise<SocialProfile> {
    const tokenRes = await fetch('https://kauth.kakao.com/oauth/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded;charset=utf-8' },
      body: new URLSearchParams({
        grant_type: 'authorization_code',
        client_id: this.clientId,
        redirect_uri: this.redirectUri,
        code,
        ...(this.clientSecret ? { client_secret: this.clientSecret } : {}),
      }),
    });
    if (!tokenRes.ok) {
      throw new Error(`Kakao token ${tokenRes.status}: ${await tokenRes.text()}`);
    }
    const { access_token } = (await tokenRes.json()) as { access_token: string };

    const userRes = await fetch('https://kapi.kakao.com/v2/user/me', {
      headers: { Authorization: `Bearer ${access_token}` },
    });
    if (!userRes.ok) {
      throw new Error(`Kakao user ${userRes.status}: ${await userRes.text()}`);
    }
    const user = (await userRes.json()) as KakaoUser;
    const account = user.kakao_account;

    return {
      providerUserId: String(user.id),
      nickname:
        account?.profile?.nickname ?? user.properties?.nickname ?? '카카오 사용자',
      verifiedEmail:
        account?.email && account.is_email_valid && account.is_email_verified
          ? account.email
          : null,
    };
  }
}
