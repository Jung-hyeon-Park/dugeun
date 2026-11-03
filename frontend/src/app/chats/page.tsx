'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { AppShell } from '@/components/AppShell';
import { Avatar } from '@/components/Avatar';
import { PlusIcon } from '@/components/icons';
import { api, ConversationSummary } from '@/lib/api';
import { formatListTime } from '@/lib/format';
import { useRequireAuth } from '@/lib/session';
import styles from '@/styles/app.module.css';

/** 홈 — 대화 목록 (캐릭터당 대화방 하나) */
export default function ChatsPage() {
  const { ready, onError } = useRequireAuth();
  const [conversations, setConversations] = useState<ConversationSummary[] | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!ready) return;
    api<ConversationSummary[]>('/conversations')
      .then(setConversations)
      .catch((err) => setError(onError(err)));
  }, [ready, onError]);

  return (
    <AppShell section="chats">
      <header className={styles.pageHeader}>
        <h1 className={styles.pageTitle}>대화</h1>
      </header>

      {error && (
        <p className={styles.error} role="alert" style={{ padding: '0 20px' }}>
          {error}
        </p>
      )}

      {conversations?.map((c) => {
        const last = c.messages[0];
        return (
          <Link key={c.id} href={`/chat/${c.id}`} className={styles.row}>
            <Avatar name={c.character.name} src={c.character.avatarUrl} />
            <div className={styles.rowBody}>
              <div className={styles.rowTitle}>{c.character.name}</div>
              <div className={styles.rowPreview}>{last?.content ?? '대화를 시작해 보세요'}</div>
            </div>
            <span className={styles.time}>{formatListTime(last?.createdAt ?? c.updatedAt)}</span>
          </Link>
        );
      })}

      {conversations && (
        <div className={styles.createPrompt}>
          <div>
            {conversations.length === 0 ? '아직 대화하는 캐릭터가 없어요' : '새로운 캐릭터를 만들어 보세요'}
            <br />
            <span className={styles.small}>성격과 취미, 만난 사이를 고르면 바로 대화할 수 있어요</span>
          </div>
          <Link href="/characters/new" className={styles.smallPrimary}>
            <PlusIcon size={16} />새 캐릭터 만들기
          </Link>
        </div>
      )}
    </AppShell>
  );
}
