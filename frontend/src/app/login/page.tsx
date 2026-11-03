'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { HeartIcon, ImageIcon, KakaoSymbol } from '@/components/icons';
import { tokenStore } from '@/lib/api';
import { SOCIAL_LOGINS, SocialProvider, socialLoginError, socialLoginUrl } from '@/lib/social';
import styles from '@/styles/auth.module.css';

const ART_STYLES = ['실사', '애니메이션', '일러스트'];

// 제공자별 버튼 모양 — 브랜드 가이드가 있는 제공자는 전용 스타일과 심볼을 쓴다
const BUTTON_STYLE: Record<SocialProvider, { className: string; icon?: React.ReactNode }> = {
  kakao: { className: styles.kakao, icon: <KakaoSymbol /> },
  google: { className: styles.outlineButton },
  apple: { className: styles.outlineButton },
};

export default function LoginPage() {
  const router = useRouter();
  const [notice, setNotice] = useState('');

  useEffect(() => {
    if (tokenStore.get()) return router.replace('/characters');
    const params = new URLSearchParams(window.location.search);
    const reason = params.get('error');
    if (reason) setNotice(socialLoginError(reason, params.get('provider')));
  }, [router]);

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
        {SOCIAL_LOGINS.map(({ provider, buttonText }) => (
          <a key={provider} href={socialLoginUrl(provider)} className={BUTTON_STYLE[provider].className}>
            {BUTTON_STYLE[provider].icon}
            {buttonText}
          </a>
        ))}
        <Link href="/login/email" className={styles.emailLink}>
          이메일로 시작하기
        </Link>
      </section>
    </main>
  );
}
