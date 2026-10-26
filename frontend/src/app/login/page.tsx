'use client';

import { useRouter } from 'next/navigation';
import { FormEvent, useState } from 'react';
import { api, tokenStore } from '@/lib/api';

export default function LoginPage() {
  const router = useRouter();
  const [mode, setMode] = useState<'login' | 'register'>('login');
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
      const body = mode === 'login' ? { email, password } : { email, password, nickname };
      const res = await api<{ accessToken: string }>(`/auth/${mode}`, {
        method: 'POST',
        body: JSON.stringify(body),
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
    <main className="container" style={{ maxWidth: 420, paddingTop: 80 }}>
      <form className="card stack" onSubmit={submit}>
        <h1 style={{ margin: 0 }}>Dugeun 💗</h1>
        <p className="muted" style={{ margin: 0 }}>
          {mode === 'login' ? '다시 만나서 반가워요' : '처음 오셨군요! 가입하고 시작해요'}
        </p>
        <input type="email" placeholder="이메일" value={email} onChange={(e) => setEmail(e.target.value)} required />
        <input
          type="password"
          placeholder="비밀번호 (8자 이상)"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
        />
        {mode === 'register' && (
          <input placeholder="닉네임 (캐릭터가 부를 이름)" value={nickname} onChange={(e) => setNickname(e.target.value)} required />
        )}
        {error && <p className="error">{error}</p>}
        <button disabled={loading}>{mode === 'login' ? '로그인' : '가입하기'}</button>
        <button type="button" className="ghost" onClick={() => setMode(mode === 'login' ? 'register' : 'login')}>
          {mode === 'login' ? '계정이 없나요? 가입하기' : '이미 계정이 있나요? 로그인'}
        </button>
      </form>
    </main>
  );
}
