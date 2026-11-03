'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { ChevronLeftIcon } from '@/components/icons';
import { api, Me, tokenStore } from '@/lib/api';
import { useRequireAuth } from '@/lib/session';
import styles from '@/styles/app.module.css';

const REASONS = ['대화가 기대와 달랐어요', '자주 사용하지 않아요', '다른 서비스를 이용할래요', '기타 (직접 입력)'];
const OTHER = REASONS[REASONS.length - 1];

export default function WithdrawPage() {
  const router = useRouter();
  const { ready, onError } = useRequireAuth();
  const [me, setMe] = useState<Me | null>(null);
  const [reason, setReason] = useState<string | null>(null);
  const [detail, setDetail] = useState('');
  const [agreed, setAgreed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!ready) return;
    api<Me>('/users/me')
      .then(setMe)
      .catch((err) => setError(onError(err)));
  }, [ready, onError]);

  async function withdraw() {
    setBusy(true);
    setError('');
    try {
      const text = reason === OTHER ? detail.trim() || '기타' : reason;
      await api('/users/me', {
        method: 'DELETE',
        body: JSON.stringify(text ? { reason: text } : {}),
      });
      tokenStore.clear();
      router.replace('/login');
    } catch (err) {
      setError(onError(err));
      setBusy(false);
    }
  }

  return (
    <main className={styles.main}>
      <header className={styles.topBar}>
        <Link href="/my/account" className={styles.iconButton} aria-label="뒤로">
          <ChevronLeftIcon />
        </Link>
        <h1 className={styles.topBarTitle}>회원 탈퇴</h1>
        <span className={styles.topBarSpacer} />
      </header>

      <div className={styles.padded} style={{ flex: 1, gap: 16 }}>
        <h2 style={{ margin: 0, fontSize: 22, lineHeight: 1.35, fontWeight: 700, letterSpacing: '-0.02em' }}>
          탈퇴하면 아래 정보가
          <br />
          모두 사라져요
        </h2>
        <div
          className={styles.card}
          style={{ padding: '14px 16px', display: 'flex', flexDirection: 'column', gap: 10, background: 'var(--surface-subtle)' }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
            <span style={{ color: 'var(--foreground-secondary)' }}>만든 캐릭터</span>
            <b style={{ fontWeight: 600 }}>{me ? `${me.characterCount}명` : '-'}</b>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
            <span style={{ color: 'var(--foreground-secondary)' }}>대화 기록 · 기억</span>
            <b style={{ fontWeight: 600 }}>전체</b>
          </div>
        </div>
        <p className={styles.muted} style={{ margin: 0 }}>
          삭제한 정보는 복구할 수 없어요. 같은 계정으로 다시 가입해도 이전 캐릭터와 대화는 돌아오지 않아요.
        </p>

        <fieldset style={{ border: 0, padding: 0, margin: 0 }}>
          <legend style={{ padding: 0, marginBottom: 6, fontSize: 14, fontWeight: 600 }}>
            떠나는 이유 <span style={{ fontWeight: 400, color: 'var(--muted-foreground)' }}>(선택)</span>
          </legend>
          {REASONS.map((r) => (
            <label key={r} style={option}>
              <input
                type="radio"
                name="reason"
                style={check}
                checked={reason === r}
                onChange={() => setReason(r)}
              />
              {r}
            </label>
          ))}
          {reason === OTHER && (
            <textarea
              aria-label="떠나는 이유 직접 입력"
              maxLength={300}
              value={detail}
              onChange={(e) => setDetail(e.target.value)}
              style={{ marginTop: 6, resize: 'none' }}
            />
          )}
        </fieldset>

        <label style={{ ...option, fontWeight: 600, borderTop: '1px solid var(--border)', paddingTop: 14 }}>
          <input type="checkbox" style={check} checked={agreed} onChange={(e) => setAgreed(e.target.checked)} />
          안내 내용을 확인했고 탈퇴에 동의해요
        </label>
        {error && (
          <p className={styles.error} role="alert">
            {error}
          </p>
        )}
      </div>

      <div className={styles.bottomBar}>
        <button type="button" className={styles.primaryButton} disabled={!agreed || !me || busy} onClick={withdraw}>
          {busy ? '탈퇴하는 중…' : '탈퇴하기'}
        </button>
        <button type="button" className={styles.ghostButton} onClick={() => router.push('/my')}>
          계속 이용하기
        </button>
      </div>
    </main>
  );
}

const option: React.CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  gap: 10,
  minHeight: 36,
  fontSize: 14,
};

// globals.css 의 input 스타일(전체 폭, 높이)을 라디오·체크박스에는 쓰지 않는다
const check: React.CSSProperties = {
  width: 18,
  height: 18,
  minHeight: 0,
  margin: 0,
  padding: 0,
  flexShrink: 0,
  boxShadow: 'none',
  accentColor: 'var(--primary)',
};
