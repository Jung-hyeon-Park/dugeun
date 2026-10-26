'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { api, ApiError, Character, Conversation, Message, tokenStore } from '@/lib/api';

type ConversationSummary = Conversation & { messages: Message[] };

export default function CharactersPage() {
  const router = useRouter();
  const [characters, setCharacters] = useState<Character[]>([]);
  const [conversations, setConversations] = useState<ConversationSummary[]>([]);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!tokenStore.get()) return router.replace('/login');
    Promise.all([api<Character[]>('/characters'), api<ConversationSummary[]>('/conversations')])
      .then(([c, conv]) => {
        setCharacters(c);
        setConversations(conv);
      })
      .catch((err) => {
        if (err instanceof ApiError && err.status === 401) {
          tokenStore.clear();
          router.replace('/login');
        } else setError(err.message);
      });
  }, [router]);

  async function startChat(characterId: string) {
    const conversation = await api<Conversation>('/conversations', {
      method: 'POST',
      body: JSON.stringify({ characterId }),
    });
    router.push(`/chat/${conversation.id}`);
  }

  function logout() {
    tokenStore.clear();
    router.replace('/login');
  }

  return (
    <main className="container stack">
      <div className="row" style={{ justifyContent: 'space-between' }}>
        <h1 style={{ margin: 0 }}>두근</h1>
        <button className="ghost" onClick={logout}>로그아웃</button>
      </div>
      {error && <p className="error">{error}</p>}

      {conversations.length > 0 && (
        <section className="stack">
          <h2 style={{ margin: '8px 0 0' }}>최근 대화</h2>
          {conversations.map((c) => (
            <button key={c.id} className="character card" onClick={() => router.push(`/chat/${c.id}`)}>
              <h3>{c.character.name}</h3>
              <p className="muted" style={{ margin: 0 }}>{c.messages[0]?.content ?? '대화를 시작해보세요'}</p>
            </button>
          ))}
        </section>
      )}

      <section className="stack">
        <div className="row" style={{ justifyContent: 'space-between', marginTop: 8 }}>
          <h2 style={{ margin: 0 }}>캐릭터</h2>
          <Link href="/characters/new" className="button-link">+ 새 캐릭터</Link>
        </div>

        {characters.length === 0 && <p className="muted">아직 캐릭터가 없어요. 새로 만들어보세요!</p>}
        <div className="grid">
          {characters.map((c) => (
            <button key={c.id} className="character card" onClick={() => startChat(c.id)}>
              <h3>{c.name}</h3>
              <p className="muted" style={{ margin: 0 }}>
                {(Array.isArray(c.persona.personality) ? c.persona.personality : []).slice(0, 3).join(' · ') ||
                  '새 대화 시작하기'}
              </p>
            </button>
          ))}
        </div>
      </section>
    </main>
  );
}
