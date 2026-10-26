'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { HeartIcon, ImageIcon, KakaoSymbol } from '@/components/icons';
import { API_URL, tokenStore } from '@/lib/api';
import styles from '@/styles/auth.module.css';

const ART_STYLES = ['실사', '애니메이션', '일러스트'];

// 백엔드가 소셜 로그인 실패 시 /login?error=<사유> 로 돌려보낸다
const LOGIN_ERRORS: Record<string, string> = {
  kakao_cancelled: '카카오 로그인을 취소했어요.',
  kakao_invalid: '로그인 요청이 만료됐어요. 다시 시도해 주세요.',
  kakao_failed: '카카오 로그인 중 문제가 생겼어요. 잠시 후 다시 시도해 주세요.',
  kakao_not_configured: '카카오 로그인이 아직 설정되지 않았어요.',
};

export default function LoginPage() {
  const router = useRouter();
  const [notice, setNotice] = useState('');

  useEffect(() => {
    if (tokenStore.get()) return router.replace('/characters');
    const reason = new URLSearchParams(window.location.search).get('error');
    if (reason) setNotice(LOGIN_ERRORS[reason] ?? '로그인 중 문제가 생겼어요.');
  }, [router]);

  // Google, Apple 은 아직 백엔드가 없음
  const comingSoon = (provider: string) => () =>
    setNotice(`${provider} 로그인은 준비 중이에요. 지금은 이메일로 시작해 주세요.`);

  return (
    <main className={styles.page}>
      <section className={styles.startHero}>
        <div className={styles.logo}>
          <HeartIcon size={30} />
        </div>
        <h1 className={styles.serviceName}>두근</h1>
        <p className={styles.startTagline}>
          나만의 캐릭터를 만들고
          <br />
          1:1로 대화해 보세요
        </p>
        <div className={styles.styleGallery}>
          {ART_STYLES.map((style) => (
            <div key={style} className={styles.styleCard}>
              <ImageIcon size={22} />
              {style}
            </div>
          ))}
        </div>
      </section>

      <section className={styles.socialButtons}>
        {notice && (
          <p className={styles.notice} role="status">
            {notice}
          </p>
        )}
        <a href={`${API_URL}/auth/kakao`} className={styles.kakao}>
          <KakaoSymbol />
          카카오로 시작하기
        </a>
        <button type="button" className={styles.outlineButton} onClick={comingSoon('Google')}>
          Google로 시작하기
        </button>
        <button type="button" className={styles.outlineButton} onClick={comingSoon('Apple')}>
          Apple로 시작하기
        </button>
        <Link href="/login/email" className={styles.emailLink}>
          이메일로 시작하기
        </Link>
      </section>
    </main>
  );
}
