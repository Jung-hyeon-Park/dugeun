'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { FormEvent, useState } from 'react';
import { ChevronLeftIcon } from '@/components/icons';
import { api, tokenStore } from '@/lib/api';
import styles from '@/styles/auth.module.css';

export default function SignupPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [nickname, setNickname] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await api<{ accessToken: string }>('/auth/register', {
        method: 'POST',
        body: JSON.stringify({ email, password, nickname }),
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
        <Link href="/login/email" className={styles.backButton} aria-label="뒤로">
          <ChevronLeftIcon />
        </Link>
      </div>

      <div className={styles.content}>
        <div className={styles.heading}>
          <h1 className={styles.title}>계정을 만들어요</h1>
          <p className={styles.tagline}>가입하고 나만의 캐릭터를 만나보세요</p>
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
            <label htmlFor="password" className={styles.label}>
              비밀번호
            </label>
            <input
              id="password"
              type="password"
              placeholder="8자 이상 입력해 주세요"
              autoComplete="new-password"
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </div>
          <div className={styles.field}>
            <label htmlFor="nickname" className={styles.label}>
              닉네임
            </label>
            <input
              id="nickname"
              placeholder="캐릭터가 나를 부를 이름"
              autoComplete="nickname"
              maxLength={30}
              value={nickname}
              onChange={(e) => setNickname(e.target.value)}
              required
            />
            <p className={styles.hint}>대화할 때 캐릭터가 이 이름으로 불러줘요</p>
          </div>
          {error && (
            <p className={styles.error} role="alert">
              {error}
            </p>
          )}
          <button type="submit" className={styles.submit} disabled={loading}>
            {loading ? '가입하는 중…' : '가입하기'}
          </button>
        </form>

        <p className={styles.switch}>
          이미 계정이 있나요? <Link href="/login/email">로그인</Link>
        </p>

        <p className={styles.terms}>가입하면 이용약관 및 개인정보 처리방침에 동의하는 것으로 간주돼요.</p>
      </div>
    </main>
  );
}
