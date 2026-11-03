import { SocialProvider } from '../../generated/prisma/client.js';

/** 제공자에게서 받아 우리 회원과 연결하는 데 쓰는 정보 */
export interface SocialProfile {
  /** 제공자 쪽 사용자 고유 ID (카카오 회원번호, Google sub, Apple sub) */
  providerUserId: string;
  nickname: string;
  /** 제공자가 인증한 이메일만 담는다 — 기존 회원 자동 연결에 쓰이므로 미인증 이메일은 null */
  verifiedEmail: string | null;
}

/**
 * 콜백으로 돌아온 값. 제공자마다 GET 쿼리(카카오, Google) 또는
 * POST 폼(Apple form_post — 첫 로그인 때만 `user` 에 이름이 옴)으로 온다.
 */
export interface OAuthCallbackParams {
  code: string;
  [key: string]: string | undefined;
}

/**
 * 소셜 로그인 제공자. 새 제공자를 붙일 땐
 * 1) 이 인터페이스를 구현하고 2) auth.module.ts 의 OAUTH_PROVIDERS 목록에 추가한다.
 */
export interface OAuthProvider {
  readonly name: SocialProvider;
  /** 필요한 키가 설정돼 있는지 — false 면 "준비 중"으로 안내 */
  readonly enabled: boolean;
  authorizeUrl(params: { state: string; redirectUri: string }): string;
  fetchProfile(params: OAuthCallbackParams, redirectUri: string): Promise<SocialProfile>;
}

export const OAUTH_PROVIDERS = Symbol('OAUTH_PROVIDERS');
