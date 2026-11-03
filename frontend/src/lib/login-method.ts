import type { LoginMethod } from './api';

export const LOGIN_METHOD_LABEL: Record<LoginMethod, string> = {
  kakao: '카카오',
  google: 'Google',
  apple: 'Apple',
  email: '이메일',
};
