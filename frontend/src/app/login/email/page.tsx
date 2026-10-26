'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { FormEvent, useEffect, useState } from 'react';
import { ChevronLeftIcon } from '@/components/icons';
import { api, tokenStore } from '@/lib/api';
import styles from '@/styles/auth.module.css';

export default function EmailLoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (tokenStore.get()) router.replace('/characters');
  }, [router]);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError('');
    setNotice('');
    setLoading(true);
    try {
      const res = await api<{ accessToken: string }>('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      });
      tokenStore.set(res.accessToken);
      router.replace('/characters');
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className={styles.page}>
      <div className={styles.topBar}>
        <Link href="/login" className={styles.backButton} aria-label="뒤로">
          <ChevronLeftIcon />
        </Link>
      </div>

      <div className={styles.content}>
        <div className={styles.heading}>
          <h1 className={styles.title}>이메일로 로그인</h1>
          <p className={styles.tagline}>가입한 이메일과 비밀번호를 입력해 주세요</p>
        </div>

        <form className={styles.form} onSubmit={submit}>
          <div className={styles.field}>
            <label htmlFor="email" className={styles.label}>
              이메일
            </label>
            <input
              id="email"
              type="email"
              placeholder="name@example.com"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>
          <div className={styles.field}>
            <div className={styles.labelRow}>
              <label htmlFor="password" className={styles.label}>
                비밀번호
              </label>
              <button
                type="button"
                className={styles.textButton}
                onClick={() => setNotice('비밀번호 찾기는 준비 중이에요.')}
              >
                비밀번호를 잊으셨나요?
              </button>
            </div>
            <input
              id="password"
              type="password"
              placeholder="8자 이상 입력해 주세요"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </div>
          {notice && <p className={styles.notice}>{notice}</p>}
          {error && (
            <p className={styles.error} role="alert">
              {error}
            </p>
          )}
          <button type="submit" className={styles.submit} disabled={loading}>
            {loading ? '로그인 중…' : '로그인'}
          </button>
        </form>

        <p className={styles.switch}>
          아직 계정이 없나요? <Link href="/signup">가입하기</Link>
        </p>

        <p className={styles.terms}>계속하면 이용약관 및 개인정보 처리방침에 동의하는 것으로 간주돼요.</p>
      </div>
    </main>
  );
}
