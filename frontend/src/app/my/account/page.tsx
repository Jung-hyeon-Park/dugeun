'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { FormEvent, useEffect, useState } from 'react';
import { Avatar } from '@/components/Avatar';
import { ChevronLeftIcon, ChevronRightIcon } from '@/components/icons';
import { api, Me, tokenStore } from '@/lib/api';
import { formatDot } from '@/lib/format';
import { LOGIN_METHOD_LABEL } from '@/lib/login-method';
import { useRequireAuth } from '@/lib/session';
import styles from '@/styles/app.module.css';

export default function AccountPage() {
  const router = useRouter();
  const { ready, onError } = useRequireAuth();
  const [me, setMe] = useState<Me | null>(null);
  const [nickname, setNickname] = useState('');
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ text: string; error?: boolean } | null>(null);

  useEffect(() => {
    if (!ready) return;
    api<Me>('/users/me')
      .then((user) => {
        setMe(user);
        setNickname(user.nickname);
      })
      .catch((err) => setMessage({ text: onError(err), error: true }));
  }, [ready, onError]);

  const trimmed = nickname.trim();
  const valid = trimmed.length >= 2 && trimmed.length <= 10;

  async function save(e: FormEvent) {
    e.preventDefault();
    if (!valid || trimmed === me?.nickname) return;
    setSaving(true);
    setMessage(null);
    try {
      const updated = await api<Me>('/users/me', {
        method: 'PATCH',
        body: JSON.stringify({ nickname: trimmed }),
      });
      setMe(updated);
      setNickname(updated.nickname);
      setMessage({ text: '닉네임을 바꿨어요.' });
    } catch (err) {
      setMessage({ text: onError(err), error: true });
    } finally {
      setSaving(false);
    }
  }

  function logout() {
    tokenStore.clear();
    router.replace('/login');
  }

  return (
    <main className={styles.main}>
      <header className={styles.topBar}>
        <Link href="/my" className={styles.iconButton} aria-label="뒤로">
          <ChevronLeftIcon />
        </Link>
        <h1 className={styles.topBarTitle}>계정 관리</h1>
        <span className={styles.topBarSpacer} />
      </header>

      {me && (
        <div className={styles.padded}>
          <div style={{ display: 'flex', justifyContent: 'center', paddingTop: 4 }}>
            <Avatar name={me.nickname} size={80} />
          </div>

          <form onSubmit={save}>
            <label htmlFor="nickname" style={{ display: 'block', marginBottom: 8, fontSize: 14, fontWeight: 500 }}>
              닉네임
            </label>
            <div style={{ display: 'flex', gap: 8 }}>
              <input
                id="nickname"
                value={nickname}
                maxLength={10}
                aria-invalid={!valid}
                aria-describedby="nickname-hint"
                onChange={(e) => setNickname(e.target.value)}
              />
              <button
                className={styles.outlineButton}
                disabled={!valid || trimmed === me.nickname || saving}
              >
                저장
              </button>
            </div>
            <p
              id="nickname-hint"
              className={message?.error || (!valid && nickname) ? styles.error : styles.muted}
              style={{ margin: '6px 0 0' }}
              role={message ? 'status' : undefined}
            >
              {message?.text ?? '2~10자 · 캐릭터가 나를 부를 때 쓰여요'}
            </p>
          </form>

          <section>
            <h2 className={styles.sectionLabel}>로그인 정보</h2>
            <div className={styles.menuItem}>
              로그인 수단
              <span className={styles.menuItemSide}>
                {me.providers.map((p) => (
                  <span key={p} className={p === 'kakao' ? styles.badgeKakao : styles.badge}>
                    {LOGIN_METHOD_LABEL[p]}
                  </span>
                ))}
                연결됨
              </span>
            </div>
            {me.email && (
              <div className={styles.menuItem}>
                이메일
                <span className={styles.menuItemSide}>{me.email}</span>
              </div>
            )}
            <div className={styles.menuItem}>
              가입일
              <span className={styles.menuItemSide}>{formatDot(me.createdAt)}</span>
            </div>
          </section>

          <section>
            <button type="button" className={styles.menuItem} onClick={logout}>
              로그아웃
              <span className={styles.menuItemSide}>
                <ChevronRightIcon size={16} />
              </span>
            </button>
            <Link href="/my/withdraw" className={styles.menuItem} style={{ fontSize: 14, color: 'var(--muted-foreground)' }}>
              회원 탈퇴
              <span className={styles.menuItemSide}>
                <ChevronRightIcon size={16} />
              </span>
            </Link>
          </section>
        </div>
      )}
      {!me && message?.error && (
        <p className={styles.error} role="alert" style={{ padding: 20 }}>
          {message.text}
        </p>
      )}
    </main>
  );
}
