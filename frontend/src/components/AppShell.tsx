'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { api, ConversationSummary } from '@/lib/api';
import styles from '@/styles/app.module.css';
import { Avatar } from './Avatar';
import { HeartIcon, MessageIcon, PlusCircleIcon, PlusIcon, UserIcon } from './icons';

type Section = 'chats' | 'my';

/** 탭 화면(대화 · 마이) 공통 틀 — 모바일은 하단 탭, 데스크톱은 왼쪽 사이드바 */
export function AppShell({ section, children }: { section: Section; children: React.ReactNode }) {
  return (
    <div className={styles.shell}>
      <Sidebar section={section} />
      <div className={styles.main}>
        <div className={styles.content}>{children}</div>
        <TabBar section={section} />
      </div>
    </div>
  );
}

function TabBar({ section }: { section: Section }) {
  return (
    <nav className={styles.tabBar} aria-label="주요 메뉴">
      <Link href="/chats" className={styles.tab} aria-current={section === 'chats' ? 'page' : undefined}>
        <MessageIcon size={22} />
        대화
      </Link>
      <Link href="/characters/new" className={styles.tab}>
        <PlusCircleIcon size={22} />
        만들기
      </Link>
      <Link href="/my" className={styles.tab} aria-current={section === 'my' ? 'page' : undefined}>
        <UserIcon size={22} />
        마이
      </Link>
    </nav>
  );
}

/**
 * 데스크톱 왼쪽 사이드바 — 새 캐릭터, 메뉴, 최근 대화.
 * refreshKey 가 바뀌면 대화 목록을 다시 불러온다 (메시지를 보낸 뒤 순서·미리보기 갱신).
 */
export function Sidebar({
  section,
  activeConversationId,
  refreshKey,
}: {
  section?: Section;
  activeConversationId?: string;
  refreshKey?: number;
}) {
  const [conversations, setConversations] = useState<ConversationSummary[]>([]);

  useEffect(() => {
    // 사이드바는 보조 정보라 실패해도 조용히 넘어간다 (본문이 오류를 안내)
    api<ConversationSummary[]>('/conversations')
      .then(setConversations)
      .catch(() => {});
  }, [refreshKey]);

  return (
    <aside className={styles.sidebar}>
      <Link href="/chats" className={styles.brand}>
        <span className={styles.brandMark}>
          <HeartIcon size={18} />
        </span>
        두근
      </Link>
      <Link href="/characters/new" className={styles.sidebarCreate}>
        <PlusIcon size={16} />새 캐릭터 만들기
      </Link>
      <nav aria-label="주요 메뉴">
        <Link href="/chats" className={styles.navItem} aria-current={section === 'chats' ? 'page' : undefined}>
          <MessageIcon size={18} />
          대화
        </Link>
      </nav>

      {conversations.length > 0 && <div className={styles.sidebarLabel}>최근 대화</div>}
      {conversations.map((c) => (
        <Link
          key={c.id}
          href={`/chat/${c.id}`}
          className={styles.room}
          aria-current={c.id === activeConversationId ? 'page' : undefined}
        >
          <Avatar name={c.character.name} src={c.character.avatarUrl} size={40} />
          <div className={styles.rowBody}>
            <div className={styles.roomName}>{c.character.name}</div>
            <div className={styles.roomPreview}>{c.messages[0]?.content ?? '대화를 시작해 보세요'}</div>
          </div>
        </Link>
      ))}

      <Link
        href="/my"
        className={`${styles.room} ${styles.sidebarFooter}`}
        aria-current={section === 'my' ? 'page' : undefined}
      >
        <span className={styles.avatar} style={{ width: 32, height: 32 }}>
          <UserIcon size={16} />
        </span>
        <span style={{ fontSize: 14, fontWeight: 500 }}>마이</span>
      </Link>
    </aside>
  );
}
