import { API_URL } from './api';

/** 백엔드 SocialProvider enum 과 같은 값 */
export type SocialProvider = 'kakao' | 'google' | 'apple';

export interface SocialLogin {
  provider: SocialProvider;
  /** 안내 문구에 쓰는 이름 */
  label: string;
  /** 버튼 문구 */
  buttonText: string;
}

/**
 * 로그인 화면에 보이는 순서대로. 백엔드에 아직 구현·설정되지 않은 제공자는
 * 누르면 백엔드가 /login?error=not_configured 로 돌려보내 "준비 중"으로 안내된다.
 */
export const SOCIAL_LOGINS: SocialLogin[] = [
  { provider: 'kakao', label: '카카오', buttonText: '카카오로 시작하기' },
  { provider: 'google', label: 'Google', buttonText: 'Google로 시작하기' },
  { provider: 'apple', label: 'Apple', buttonText: 'Apple로 시작하기' },
];

export const socialLoginUrl = (provider: SocialProvider) => `${API_URL}/auth/${provider}`;

/** 백엔드가 보내는 /login?error=<사유>&provider=<이름> 을 안내 문구로 */
export function socialLoginError(reason: string, provider: string | null) {
  const label = SOCIAL_LOGINS.find((s) => s.provider === provider)?.label ?? '소셜';
  switch (reason) {
    case 'not_configured':
      return `${label} 로그인은 준비 중이에요. 지금은 이메일로 시작해 주세요.`;
    case 'cancelled':
      return `${label} 로그인을 취소했어요.`;
    case 'invalid':
      return '로그인 요청이 만료됐어요. 다시 시도해 주세요.';
    default:
      return `${label} 로그인 중 문제가 생겼어요. 잠시 후 다시 시도해 주세요.`;
  }
}
