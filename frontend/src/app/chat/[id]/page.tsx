'use client';

import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { FormEvent, KeyboardEvent, useCallback, useEffect, useRef, useState } from 'react';
import { Sidebar } from '@/components/AppShell';
import { Avatar } from '@/components/Avatar';
import { CharacterProfile } from '@/components/CharacterProfile';
import {
  AlertCircleIcon,
  ArrowRightIcon,
  ChevronLeftIcon,
  MoreVerticalIcon,
  RotateIcon,
  WifiOffIcon,
} from '@/components/icons';
import {
  api,
  ApiError,
  ChatEvent,
  Conversation,
  Message,
  streamChat,
  streamRetry,
} from '@/lib/api';
import { formatFullDate, formatTime, isSameDay } from '@/lib/format';
import { subject } from '@/lib/korean';
import { useOnline, useRequireAuth } from '@/lib/session';
import app from '@/styles/app.module.css';
import styles from '@/styles/chat.module.css';

const PAGE_SIZE = 50;
/** 첫 글자가 이 시간 안에 안 오면 "답장을 쓰고 있어요…" 로 안내 */
const SLOW_AFTER_MS = 10_000;
/** 첫 글자가 이 시간 안에 안 오면 끊고 "답장 다시 받기" 를 보여준다 */
const TIMEOUT_MS = 30_000;

/** 서버에 저장된 메시지, 또는 보내지 못해 화면에만 있는 내 메시지 */
type Item =
  | { kind: 'message'; message: Message }
  | { kind: 'failed'; id: string; content: string; reason: string; createdAt: string };

type ReplyState = 'idle' | 'waiting' | 'slow' | 'streaming';

const itemTime = (item: Item) => (item.kind === 'message' ? item.message.createdAt : item.createdAt);
const itemKey = (item: Item) => (item.kind === 'message' ? item.message.id : item.id);

export default function ChatPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { ready, onError } = useRequireAuth();
  const online = useOnline();

  const [conversation, setConversation] = useState<Conversation | null>(null);
  const [items, setItems] = useState<Item[]>([]);
  const [hasMore, setHasMore] = useState(false);
  const [reply, setReply] = useState<ReplyState>('idle');
  const [draft, setDraft] = useState('');
  const [input, setInput] = useState('');
  const [notice, setNotice] = useState('');
  const [sidebarKey, setSidebarKey] = useState(0);
  const feedRef = useRef<HTMLDivElement>(null);
  const stickToBottom = useRef(true);

  const loadMessages = useCallback(async () => {
    const messages = await api<Message[]>(`/conversations/${id}/messages?limit=${PAGE_SIZE}`);
    setItems(messages.map((message) => ({ kind: 'message', message })));
    setHasMore(messages.length === PAGE_SIZE);
  }, [id]);

  useEffect(() => {
    if (!ready) return;
    Promise.all([api<Conversation>(`/conversations/${id}`), loadMessages()])
      .then(([conv]) => setConversation(conv))
      .catch((err) => {
        if (onError(err)) router.replace('/chats');
      });
  }, [id, ready, router, onError, loadMessages]);

  // 새 메시지·답장이 오면 맨 아래로 (이전 대화를 불러올 땐 위치 유지)
  useEffect(() => {
    if (stickToBottom.current) feedRef.current?.scrollTo({ top: feedRef.current.scrollHeight });
    stickToBottom.current = true;
  }, [items, draft, reply]);

  async function loadOlder() {
    const first = items.find((i) => i.kind === 'message');
    if (first?.kind !== 'message') return;
    const older = await api<Message[]>(
      `/conversations/${id}/messages?limit=${PAGE_SIZE}&before=${first.message.id}`,
    ).catch(() => null);
    if (!older) return;
    stickToBottom.current = false;
    setItems((list) => [...older.map((message) => ({ kind: 'message' as const, message })), ...list]);
    setHasMore(older.length === PAGE_SIZE);
  }

  /**
   * 답장 스트림 하나를 처리한다. 첫 글자가 늦으면 안내, 너무 늦으면 끊는다.
   * 반환값: 내 메시지가 서버에 저장됐는지 (보내기 실패 판단용)
   */
  async function runReply(start: (onEvent: (e: ChatEvent) => void, signal: AbortSignal) => Promise<void>) {
    const abort = new AbortController();
    const slowTimer = setTimeout(() => setReply('slow'), SLOW_AFTER_MS);
    const timeoutTimer = setTimeout(() => abort.abort(), TIMEOUT_MS);
    const clearTimers = () => {
      clearTimeout(slowTimer);
      clearTimeout(timeoutTimer);
    };

    let delivered = false;
    let finished = false;
    let partial = '';
    setReply('waiting');
    setDraft('');
    try {
      await start((event) => {
        if (event.type === 'user_message') {
          delivered = true;
          setItems((list) => [...list, { kind: 'message', message: event.message }]);
        } else if (event.type === 'delta') {
          clearTimers();
          partial += event.text;
          setReply('streaming');
          setDraft((d) => d + event.text);
        } else if (event.type === 'done') {
          finished = true;
          setItems((list) => [...list, { kind: 'message', message: event.message }]);
          setConversation((c) => (c ? { ...c, intimacy: event.intimacy } : c));
        }
        // error 이벤트: 답장이 없으면 아래에서 "답장 다시 받기" 로 안내된다
      }, abort.signal);
    } catch (err) {
      if (!delivered) throw err;
    } finally {
      clearTimers();
      setReply('idle');
      setDraft('');
      setSidebarKey((k) => k + 1);
    }
    // 답장이 도중에 끊겼으면 서버가 받은 만큼 저장하므로 다시 불러온다
    if (!finished && partial) await loadMessages().catch(() => {});
    return delivered;
  }

  async function send(content: string, retryOf?: string) {
    if (!content || reply !== 'idle' || !online) return;
    setNotice('');
    if (retryOf) setItems((list) => list.filter((i) => itemKey(i) !== retryOf));
    try {
      await runReply((onEvent, signal) => streamChat(id, content, onEvent, signal));
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        onError(err);
        return;
      }
      setItems((list) => [
        ...list,
        {
          kind: 'failed',
          id: crypto.randomUUID(),
          content,
          reason: err instanceof ApiError && err.status === 429 ? err.message : '보내지 못했어요',
          createdAt: new Date().toISOString(),
        },
      ]);
    }
  }

  async function retryReply() {
    if (reply !== 'idle' || !online) return;
    setNotice('');
    try {
      await runReply((onEvent, signal) => streamRetry(id, onEvent, signal));
    } catch (err) {
      const message = onError(err);
      if (message) setNotice(message);
    }
  }

  function submit(e?: FormEvent) {
    e?.preventDefault();
    const content = input.trim();
    if (!content || reply !== 'idle' || !online) return;
    setInput('');
    send(content);
  }

  function onKeyDown(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      submit();
    }
  }

  async function afterReset() {
    const [conv] = await Promise.all([api<Conversation>(`/conversations/${id}`), loadMessages()]);
    setConversation(conv);
    setSidebarKey((k) => k + 1);
  }

  const name = conversation?.character.name ?? '';
  const lastMessage = [...items].reverse().find((i) => i.kind === 'message');
  // 마지막 메시지가 내 것인데 답장이 없으면 (오류·지연·중단) 다시 받기를 보여준다
  const replyMissing =
    reply === 'idle' && lastMessage?.kind === 'message' && lastMessage.message.role === 'user';

  return (
    <div className={styles.layout}>
      <Sidebar section="chats" activeConversationId={id} refreshKey={sidebarKey} />

      <main className={styles.chat}>
        <header className={styles.header}>
          <Link href="/chats" className={`${app.iconButton} ${styles.back}`} aria-label="뒤로">
            <ChevronLeftIcon />
          </Link>
          {conversation && <Avatar name={name} src={conversation.character.avatarUrl} size={36} />}
          <div className={styles.headerBody}>
            <h1 className={styles.headerName}>{name}</h1>
            {conversation && <div className={styles.headerMeta}>친밀도 Lv.{conversation.intimacy.level}</div>}
          </div>
          <Link
            href={`/chat/${id}/profile`}
            className={`${app.iconButton} ${styles.profileLink}`}
            aria-label={`${name} 프로필`}
          >
            <MoreVerticalIcon />
          </Link>
        </header>

        {!online && (
          <div className={styles.offline} role="status">
            <WifiOffIcon size={16} />
            인터넷 연결이 끊겼어요. 다시 연결하는 중…
          </div>
        )}

        <div className={styles.feed} ref={feedRef} aria-live="polite">
          {hasMore && (
            <button type="button" className={styles.loadMore} onClick={loadOlder}>
              이전 대화 더 보기
            </button>
          )}

          {items.map((item, index) => {
            const prev = items[index - 1];
            const next = items[index + 1];
            const time = itemTime(item);
            const divider = (!prev || !isSameDay(itemTime(prev), time)) && (
              <div className={styles.dateDivider}>{formatFullDate(time)}</div>
            );

            if (item.kind === 'failed') {
              return (
                <div key={item.id} style={{ display: 'contents' }}>
                  {divider}
                  <div className={styles.failed}>
                    <div className={styles.failedRow}>
                      <span style={{ color: 'var(--destructive)', display: 'flex' }} role="img" aria-label="전송 실패">
                        <AlertCircleIcon size={18} />
                      </span>
                      <div className={styles.mineFailed}>{item.content}</div>
                    </div>
                    <div className={styles.failedRow}>
                      <span className={styles.failedText}>{item.reason}</span>
                      <button
                        type="button"
                        className={styles.mini}
                        disabled={reply !== 'idle' || !online}
                        onClick={() => send(item.content, item.id)}
                      >
                        <RotateIcon size={12} />
                        다시 보내기
                      </button>
                      <button
                        type="button"
                        className={styles.mini}
                        onClick={() => setItems((list) => list.filter((i) => itemKey(i) !== item.id))}
                      >
                        삭제
                      </button>
                    </div>
                  </div>
                </div>
              );
            }

            const { message } = item;
            const mine = message.role === 'user';
            // 같은 사람이 같은 분에 이어 보낸 메시지는 마지막에만 시각 표시
            const showTime = !(
              next?.kind === 'message' &&
              next.message.role === message.role &&
              formatTime(next.message.createdAt) === formatTime(message.createdAt)
            );
            return (
              <div key={message.id} style={{ display: 'contents' }}>
                {divider}
                <div className={mine ? styles.lineMine : styles.line}>
                  <div className={mine ? styles.mine : styles.ai}>{message.content}</div>
                  {showTime && <span className={styles.time}>{formatTime(message.createdAt)}</span>}
                </div>
              </div>
            );
          })}

          {reply === 'streaming' && (
            <div className={styles.line}>
              <div className={styles.ai}>{draft}</div>
            </div>
          )}
          {(reply === 'waiting' || reply === 'slow') && (
            <div className={styles.typing} role="status" aria-label={`${subject(name)} 답장을 쓰고 있어요`}>
              <span className={styles.dots} aria-hidden="true">
                <span />
                <span />
                <span />
              </span>
              {reply === 'slow' && `${subject(name)} 답장을 쓰고 있어요…`}
            </div>
          )}

          {replyMissing && conversation && (
            <div className={styles.replyFailed}>
              <div className={styles.replyFailedBubble}>
                <AlertCircleIcon size={16} />
                {notice || `${subject(name)} 답장을 하지 못했어요`}
              </div>
              <button type="button" className={styles.mini} onClick={retryReply} disabled={!online}>
                <RotateIcon size={12} />
                답장 다시 받기
              </button>
            </div>
          )}
        </div>

        <form className={styles.composer} onSubmit={submit}>
          <label htmlFor="message" className="sr-only">
            메시지
          </label>
          <textarea
            id="message"
            rows={1}
            className={styles.input}
            placeholder="메시지 보내기"
            maxLength={2000}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={onKeyDown}
          />
          <button
            className={styles.send}
            aria-label="보내기"
            disabled={reply !== 'idle' || !input.trim() || !online}
          >
            <ArrowRightIcon size={18} />
          </button>
        </form>
      </main>

      {conversation && (
        <aside className={styles.aside} aria-label={`${name} 프로필`}>
          <CharacterProfile
            key={conversation.id}
            conversation={conversation}
            onReset={afterReset}
            onDeleted={() => router.replace('/chats')}
          />
        </aside>
      )}
    </div>
  );
}

