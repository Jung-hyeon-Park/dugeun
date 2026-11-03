'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import { Avatar } from '@/components/Avatar';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import {
  ChevronLeftIcon,
  MessageIcon,
  MoreVerticalIcon,
  PlusIcon,
  TrashIcon,
  UserIcon,
  XCircleIcon,
} from '@/components/icons';
import { api, Character, Conversation, ConversationSummary, Me } from '@/lib/api';
import { formatDot, formatRelativeDay } from '@/lib/format';
import { object, subject } from '@/lib/korean';
import { useRequireAuth } from '@/lib/session';
import styles from '@/styles/app.module.css';

type Pending = { kind: 'reset' | 'delete'; character: Character } | null;

/** 내 캐릭터 관리 — 캐릭터별 친밀도·마지막 대화, 더보기 메뉴로 초기화·삭제 */
export default function MyCharactersPage() {
  const router = useRouter();
  const { ready, onError } = useRequireAuth();
  const [characters, setCharacters] = useState<Character[] | null>(null);
  const [conversations, setConversations] = useState<Record<string, ConversationSummary>>({});
  const [menuFor, setMenuFor] = useState<string | null>(null);
  const [pending, setPending] = useState<Pending>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    const [me, chars, convs] = await Promise.all([
      api<Me>('/users/me'),
      api<Character[]>('/characters'),
      api<ConversationSummary[]>('/conversations'),
    ]);
    // 목록 API 는 공개 캐릭터도 주므로 내가 만든 캐릭터만
    setCharacters(chars.filter((c) => c.ownerId === me.id));
    setConversations(Object.fromEntries(convs.map((c) => [c.characterId, c])));
  }, []);

  useEffect(() => {
    if (ready) load().catch((err) => setError(onError(err)));
  }, [ready, load, onError]);

  // 메뉴 밖을 누르면 닫기
  useEffect(() => {
    if (!menuFor) return;
    const close = () => setMenuFor(null);
    window.addEventListener('click', close);
    return () => window.removeEventListener('click', close);
  }, [menuFor]);

  /** 대화방은 캐릭터당 하나 — 없으면 만들어서 연다 */
  async function conversationOf(character: Character) {
    const existing = conversations[character.id];
    if (existing) return existing.id;
    const created = await api<Conversation>('/conversations', {
      method: 'POST',
      body: JSON.stringify({ characterId: character.id }),
    });
    return created.id;
  }

  async function open(character: Character, path = '') {
    try {
      router.push(`/chat/${await conversationOf(character)}${path}`);
    } catch (err) {
      setError(onError(err));
    }
  }

  async function confirm() {
    if (!pending) return;
    setBusy(true);
    setError('');
    try {
      if (pending.kind === 'reset') {
        const id = conversations[pending.character.id]?.id;
        if (id) await api(`/conversations/${id}/messages`, { method: 'DELETE' });
      } else {
        await api(`/characters/${pending.character.id}`, { method: 'DELETE' });
      }
      await load();
    } catch (err) {
      setError(onError(err));
    } finally {
      setBusy(false);
      setPending(null);
    }
  }

  return (
    <main className={styles.main}>
      <header className={styles.topBar}>
        <Link href="/my" className={styles.iconButton} aria-label="뒤로">
          <ChevronLeftIcon />
        </Link>
        <h1 className={styles.topBarTitle}>내 캐릭터</h1>
        <span className={styles.topBarSpacer} />
      </header>

      <div className={styles.padded} style={{ flex: 1, gap: 10 }}>
        {characters && <p className={styles.muted} style={{ margin: 0 }}>총 {characters.length}명</p>}
        {error && (
          <p className={styles.error} role="alert">
            {error}
          </p>
        )}

        {characters?.map((c) => {
          const conv = conversations[c.id];
          const last = conv?.messages[0]?.createdAt;
          return (
            <div key={c.id} style={{ position: 'relative' }}>
              <div className={styles.card} style={{ padding: '12px 6px 12px 14px', display: 'flex', gap: 12, alignItems: 'center' }}>
                <button
                  type="button"
                  onClick={() => open(c)}
                  aria-label={`${c.name} 대화 열기`}
                  style={{ all: 'unset', cursor: 'pointer', flex: 1, minWidth: 0, display: 'flex', gap: 12, alignItems: 'center' }}
                >
                  <Avatar name={c.name} src={c.avatarUrl} />
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      <span style={{ fontSize: 15, fontWeight: 600 }}>{c.name}</span>
                      {c.persona.relationship && (
                        <span className={c.persona.relationship === '연인' ? styles.badgePrimary : styles.badge}>
                          {c.persona.relationship}
                        </span>
                      )}
                    </div>
                    <div className={styles.small} style={{ marginTop: 3 }}>
                      친밀도 Lv.{conv?.intimacy.level ?? 1}
                    </div>
                    <div className={styles.small}>
                      만든 날 {formatDot(c.createdAt).slice(5)}
                      {last && ` · 마지막 대화 ${formatRelativeDay(last)}`}
                    </div>
                  </div>
                </button>
                <button
                  type="button"
                  className={styles.iconButton}
                  aria-label={`${c.name} 더보기`}
                  aria-expanded={menuFor === c.id}
                  onClick={(e) => {
                    e.stopPropagation();
                    setMenuFor(menuFor === c.id ? null : c.id);
                  }}
                >
                  <MoreVerticalIcon />
                </button>
              </div>

              {menuFor === c.id && (
                <div className={styles.popover} role="menu" onClick={(e) => e.stopPropagation()}>
                  <button type="button" role="menuitem" className={styles.popoverItem} onClick={() => open(c)}>
                    <MessageIcon size={18} />
                    대화하기
                  </button>
                  <button type="button" role="menuitem" className={styles.popoverItem} onClick={() => open(c, '/profile')}>
                    <UserIcon size={18} />
                    프로필 보기
                  </button>
                  {conv && (
                    <button
                      type="button"
                      role="menuitem"
                      className={styles.popoverItem}
                      onClick={() => {
                        setMenuFor(null);
                        setPending({ kind: 'reset', character: c });
                      }}
                    >
                      <TrashIcon size={18} />
                      대화 기록 초기화
                    </button>
                  )}
                  <button
                    type="button"
                    role="menuitem"
                    className={styles.popoverItemDanger}
                    onClick={() => {
                      setMenuFor(null);
                      setPending({ kind: 'delete', character: c });
                    }}
                  >
                    <XCircleIcon size={18} />
                    캐릭터 삭제
                  </button>
                </div>
              )}
            </div>
          );
        })}
      </div>

      <div className={styles.bottomBar}>
        <Link href="/characters/new" className={styles.primaryButton}>
          <PlusIcon size={18} />새 캐릭터 만들기
        </Link>
      </div>

      <ConfirmDialog
        open={pending?.kind === 'reset'}
        title="대화 기록을 초기화할까요?"
        description={`주고받은 메시지가 모두 지워지고 친밀도도 처음으로 돌아가요. ${pending ? subject(pending.character.name) : ''} 기억하는 것은 남아 있어요.`}
        confirmText="초기화"
        busy={busy}
        onConfirm={confirm}
        onCancel={() => setPending(null)}
      />
      <ConfirmDialog
        open={pending?.kind === 'delete'}
        title={`${pending ? object(pending.character.name) : ''} 삭제할까요?`}
        description="대화 기록과 기억까지 모두 사라지고 되돌릴 수 없어요."
        confirmText="삭제"
        busy={busy}
        onConfirm={confirm}
        onCancel={() => setPending(null)}
      />
    </main>
  );
}
