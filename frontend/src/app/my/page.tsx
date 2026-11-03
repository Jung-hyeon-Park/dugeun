'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { AppShell } from '@/components/AppShell';
import { Avatar } from '@/components/Avatar';
import { ChevronRightIcon } from '@/components/icons';
import { api, Me } from '@/lib/api';
import { LOGIN_METHOD_LABEL } from '@/lib/login-method';
import { useRequireAuth } from '@/lib/session';
import styles from '@/styles/app.module.css';

export default function MyPage() {
  const { ready, onError } = useRequireAuth();
  const [me, setMe] = useState<Me | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!ready) return;
    api<Me>('/users/me')
      .then(setMe)
      .catch((err) => setError(onError(err)));
  }, [ready, onError]);

  return (
    <AppShell section="my">
      <header className={styles.pageHeader}>
        <h1 className={styles.pageTitle}>마이</h1>
      </header>

      <div className={styles.padded} style={{ paddingTop: 4, gap: 24 }}>
        {error && (
          <p className={styles.error} role="alert">
            {error}
          </p>
        )}
        {me && (
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <Avatar name={me.nickname} size={56} />
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontSize: 18, lineHeight: '26px', fontWeight: 700 }}>{me.nickname}</div>
              <div className={styles.muted}>
                {LOGIN_METHOD_LABEL[me.providers[0] ?? 'email']} 계정으로 로그인
              </div>
            </div>
            <Link href="/my/account" className={styles.outlineButton} style={{ height: 36, fontSize: 13 }}>
              편집
            </Link>
          </div>
        )}

        <section>
          <h2 className={styles.sectionLabel}>내 활동</h2>
          <Link href="/my/characters" className={styles.menuItem}>
            내 캐릭터 관리
            <span className={styles.menuItemSide}>
              {me && `${me.characterCount}명`}
              <ChevronRightIcon size={16} />
            </span>
          </Link>
        </section>

        <section>
          <h2 className={styles.sectionLabel}>설정</h2>
          <Link href="/my/account" className={styles.menuItem}>
            계정 관리
            <span className={styles.menuItemSide}>
              <ChevronRightIcon size={16} />
            </span>
          </Link>
        </section>
      </div>
    </AppShell>
  );
}
