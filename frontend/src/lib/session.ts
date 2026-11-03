'use client';

import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import { ApiError, tokenStore } from './api';

/**
 * 로그인이 필요한 화면에서 사용. 토큰이 없으면 로그인 화면으로 보내고,
 * 반환하는 onError 는 401 이면 로그아웃 처리, 그 밖엔 메시지를 돌려준다.
 */
export function useRequireAuth() {
  const router = useRouter();
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (!tokenStore.get()) router.replace('/login');
    else setReady(true);
  }, [router]);

  const onError = useCallback(
    (err: unknown) => {
      if (err instanceof ApiError && err.status === 401) {
        tokenStore.clear();
        router.replace('/login');
        return '';
      }
      return err instanceof Error ? err.message : '문제가 생겼어요. 잠시 후 다시 시도해 주세요.';
    },
    [router],
  );

  return { ready, onError };
}

/** 오프라인 여부 — 연결되면 자동으로 false 로 돌아온다 */
export function useOnline() {
  const [online, setOnline] = useState(true);
  useEffect(() => {
    const update = () => setOnline(navigator.onLine);
    update();
    window.addEventListener('online', update);
    window.addEventListener('offline', update);
    return () => {
      window.removeEventListener('online', update);
      window.removeEventListener('offline', update);
    };
  }, []);
  return online;
}
