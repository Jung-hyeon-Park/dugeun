'use client';

import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { CharacterProfile } from '@/components/CharacterProfile';
import { XIcon } from '@/components/icons';
import { api, Conversation } from '@/lib/api';
import { useRequireAuth } from '@/lib/session';
import styles from '@/styles/app.module.css';

/** 캐릭터 프로필 (모바일) — 데스크톱에선 채팅 화면 오른쪽에 같은 내용이 보인다 */
export default function CharacterProfilePage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { ready, onError } = useRequireAuth();
  const [conversation, setConversation] = useState<Conversation | null>(null);

  useEffect(() => {
    if (!ready) return;
    api<Conversation>(`/conversations/${id}`)
      .then(setConversation)
      .catch((err) => {
        if (onError(err)) router.replace('/chats');
      });
  }, [id, ready, router, onError]);

  return (
    <main className={styles.main}>
      <header className={styles.topBarPlain}>
        <Link href={`/chat/${id}`} className={styles.iconButton} aria-label="닫기">
          <XIcon />
        </Link>
        <h1 className={styles.topBarTitle}>프로필</h1>
        <span className={styles.topBarSpacer} />
      </header>
      <div style={{ padding: '0 20px 28px' }}>
        {conversation && (
          <CharacterProfile
            conversation={conversation}
            onReset={() => router.push(`/chat/${id}`)}
            onDeleted={() => router.replace('/chats')}
          />
        )}
      </div>
    </main>
  );
}
