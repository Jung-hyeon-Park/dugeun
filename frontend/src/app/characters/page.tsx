'use client';

import { useRouter } from 'next/navigation';
import { FormEvent, useEffect, useState } from 'react';
import { api, ApiError, Character, Conversation, Message, tokenStore } from '@/lib/api';

type ConversationSummary = Conversation & { messages: Message[] };

const splitList = (value: string) =>
  value
    .split(',')
    .map((v) => v.trim())
    .filter(Boolean);

export default function CharactersPage() {
  const router = useRouter();
  const [characters, setCharacters] = useState<Character[]>([]);
  const [conversations, setConversations] = useState<ConversationSummary[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [error, setError] = useState('');

  const [name, setName] = useState('');
  const [personality, setPersonality] = useState('');
  const [hobbies, setHobbies] = useState('');
  const [speechStyle, setSpeechStyle] = useState('');
  const [background, setBackground] = useState('');
  const [greeting, setGreeting] = useState('');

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

  async function createCharacter(e: FormEvent) {
    e.preventDefault();
    setError('');
    try {
      const created = await api<Character>('/characters', {
        method: 'POST',
        body: JSON.stringify({
          name,
          greeting: greeting || undefined,
          persona: {
            personality: splitList(personality),
            hobbies: splitList(hobbies),
            speechStyle,
            background,
          },
        }),
      });
      setCharacters([created, ...characters]);
      setShowForm(false);
    } catch (err) {
      setError((err as Error).message);
    }
  }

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
        <h1 style={{ margin: 0 }}>Dugeun 💗</h1>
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
          <button onClick={() => setShowForm(!showForm)}>{showForm ? '닫기' : '+ 새 캐릭터'}</button>
        </div>

        {showForm && (
          <form className="card stack" onSubmit={createCharacter}>
            <input placeholder="이름" value={name} onChange={(e) => setName(e.target.value)} required />
            <input placeholder="성격 (쉼표로 구분: 다정함, 장난기 많음)" value={personality} onChange={(e) => setPersonality(e.target.value)} />
            <input placeholder="취미 (쉼표로 구분: 카페 투어, 고양이)" value={hobbies} onChange={(e) => setHobbies(e.target.value)} />
            <input placeholder="말투 (예: 반말, 애교 섞인 말투)" value={speechStyle} onChange={(e) => setSpeechStyle(e.target.value)} />
            <textarea placeholder="배경 설정" value={background} onChange={(e) => setBackground(e.target.value)} />
            <input placeholder="첫인사" value={greeting} onChange={(e) => setGreeting(e.target.value)} />
            <button>만들기</button>
          </form>
        )}

        {characters.length === 0 && !showForm && <p className="muted">아직 캐릭터가 없어요. 새로 만들어보세요!</p>}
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
