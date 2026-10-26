'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useRef } from 'react';
import { api, tokenStore } from '@/lib/api';
import styles from '@/styles/auth.module.css';

/** 소셜 로그인 후 백엔드가 보내준 일회용 코드를 토큰으로 바꾼다 */
export default function AuthCallbackPage() {
  const router = useRouter();
  const exchanged = useRef(false);

  useEffect(() => {
    // 코드는 한 번만 쓸 수 있어서 StrictMode 의 이중 실행을 막는다
    if (exchanged.current) return;
    exchanged.current = true;

    const code = new URLSearchParams(window.location.search).get('code');
    if (!code) return router.replace('/login?error=kakao_invalid');

    api<{ accessToken: string }>('/auth/exchange', {
      method: 'POST',
      body: JSON.stringify({ code }),
    })
      .then((res) => {
        tokenStore.set(res.accessToken);
        router.replace('/characters');
      })
      .catch(() => router.replace('/login?error=kakao_invalid'));
  }, [router]);

  return (
    <main className={styles.page}>
      <p className={styles.startTagline} style={{ margin: 'auto' }} role="status">
        로그인하는 중이에요…
      </p>
    </main>
  );
}
