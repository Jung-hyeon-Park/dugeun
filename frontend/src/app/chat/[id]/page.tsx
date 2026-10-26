'use client';

import { useParams, useRouter } from 'next/navigation';
import { FormEvent, KeyboardEvent, useEffect, useRef, useState } from 'react';
import { api, ApiError, Conversation, Message, streamChat, tokenStore } from '@/lib/api';

type Bubble = Pick<Message, 'id' | 'content'> & { role: Message['role'] | 'error' };

export default function ChatPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [conversation, setConversation] = useState<Conversation | null>(null);
  const [bubbles, setBubbles] = useState<Bubble[]>([]);
  const [draft, setDraft] = useState<string | null>(null);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!tokenStore.get()) return router.replace('/login');
    Promise.all([api<Conversation>(`/conversations/${id}`), api<Message[]>(`/conversations/${id}/messages`)])
      .then(([conv, messages]) => {
        setConversation(conv);
        setBubbles(messages);
      })
      .catch(() => router.replace('/characters'));
  }, [id, router]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [bubbles, draft]);

  async function send(e?: FormEvent) {
    e?.preventDefault();
    const content = input.trim();
    if (!content || sending) return;
    setInput('');
    setSending(true);
    setDraft('');

    try {
      await streamChat(id, content, (event) => {
        if (event.type === 'user_message') setBubbles((b) => [...b, event.message]);
        else if (event.type === 'delta') setDraft((d) => (d ?? '') + event.text);
        else if (event.type === 'done') setBubbles((b) => [...b, event.message]);
        else if (event.type === 'error')
          setBubbles((b) => [...b, { id: crypto.randomUUID(), role: 'error', content: event.message }]);
      });
    } catch (err) {
      const message = err instanceof ApiError ? err.message : '메시지를 보내지 못했어요.';
      setBubbles((b) => [...b, { id: crypto.randomUUID(), role: 'error', content: message }]);
      setInput(content);
    } finally {
      setDraft(null);
      setSending(false);
    }
  }

  function onKeyDown(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      send();
    }
  }

  return (
    <div className="chat">
      <header>
        <button className="ghost" onClick={() => router.push('/characters')}>←</button>
        <h2>{conversation?.character.name ?? ''}</h2>
      </header>

      <div className="messages">
        {bubbles.map((b) => (
          <div key={b.id} className={`bubble ${b.role}`}>{b.content}</div>
        ))}
        {draft !== null && <div className="bubble assistant">{draft || '…'}</div>}
        <div ref={bottomRef} />
      </div>

      <form className="composer" onSubmit={send}>
        <textarea
          rows={1}
          placeholder="메시지를 입력하세요"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={onKeyDown}
        />
        <button disabled={sending || !input.trim()}>전송</button>
      </form>
    </div>
  );
}
