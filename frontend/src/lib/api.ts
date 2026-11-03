export const API_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000';

const TOKEN_KEY = 'dugeun.token';

export const tokenStore = {
  get: () => (typeof window === 'undefined' ? null : localStorage.getItem(TOKEN_KEY)),
  set: (token: string) => localStorage.setItem(TOKEN_KEY, token),
  clear: () => localStorage.removeItem(TOKEN_KEY),
};

/** 캐릭터 설정 (JSONB). 캐릭터 만들기 화면에서 채우는 키 */
export interface Persona {
  gender?: string;
  /** 숫자(세) — 예전 캐릭터는 '20대 초반' 같은 문자열 */
  age?: number | string;
  relationship?: string;
  job?: string;
  personality?: string[];
  hobbies?: string[];
  extra?: string;
  hair?: string;
  vibe?: string;
  appearance?: string;
  speechStyle?: string;
  [key: string]: unknown;
}

export interface Character {
  id: string;
  ownerId: string;
  name: string;
  persona: Persona;
  greeting: string | null;
  avatarUrl: string | null;
  isPublic: boolean;
  createdAt: string;
}

export interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  createdAt: string;
}

/** 친밀도 — 내가 보낸 메시지 수로 정해짐 (Lv.1 ~ Lv.10) */
export interface Intimacy {
  level: number;
  /** 다음 레벨까지 진행률 0~1 */
  progress: number;
}

export interface Conversation {
  id: string;
  characterId: string;
  updatedAt: string;
  character: Character;
  intimacy: Intimacy;
}

/** 대화 목록 항목 — 마지막 메시지 1개 포함 */
export type ConversationSummary = Conversation & { messages: Message[] };

export interface Memory {
  id: string;
  content: string;
  importance: number;
  createdAt: string;
}

export type LoginMethod = 'kakao' | 'google' | 'apple' | 'email';

export interface Me {
  id: string;
  email: string | null;
  nickname: string;
  createdAt: string;
  providers: LoginMethod[];
  characterCount: number;
}

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

function headers(): HeadersInit {
  const token = tokenStore.get();
  return {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

async function raise(res: Response): Promise<never> {
  const body = await res.json().catch(() => ({}));
  const message = Array.isArray(body.message) ? body.message.join('\n') : body.message;
  throw new ApiError(res.status, message ?? res.statusText);
}

export async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  const res = await fetch(`${API_URL}${path}`, { ...init, headers: headers() });
  if (!res.ok) await raise(res);
  return res.status === 204 ? (undefined as T) : res.json();
}

export type ChatEvent =
  | { type: 'user_message'; message: Message }
  | { type: 'delta'; text: string }
  | { type: 'done'; message: Message; intimacy: Intimacy }
  | { type: 'error'; message: string };

/** 메시지를 보내고 캐릭터의 답장을 스트리밍으로 받는다 */
export function streamChat(
  conversationId: string,
  content: string,
  onEvent: (event: ChatEvent) => void,
  signal?: AbortSignal,
) {
  return streamEvents(`/conversations/${conversationId}/messages`, { content }, onEvent, signal);
}

/** 답장 다시 받기 — 마지막 내 메시지에 답장이 없을 때 */
export function streamRetry(
  conversationId: string,
  onEvent: (event: ChatEvent) => void,
  signal?: AbortSignal,
) {
  return streamEvents(`/conversations/${conversationId}/reply`, undefined, onEvent, signal);
}

/** POST + SSE 응답을 읽는다 (EventSource 는 POST/헤더를 못 써서 fetch 로 직접 파싱) */
async function streamEvents(
  path: string,
  body: object | undefined,
  onEvent: (event: ChatEvent) => void,
  signal?: AbortSignal,
) {
  const res = await fetch(`${API_URL}${path}`, {
    method: 'POST',
    headers: headers(),
    body: body ? JSON.stringify(body) : undefined,
    signal,
  });
  if (!res.ok || !res.body) await raise(res);

  const reader = res.body!.pipeThrough(new TextDecoderStream()).getReader();
  let buffer = '';
  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += value;
    let idx: number;
    while ((idx = buffer.indexOf('\n\n')) !== -1) {
      const raw = buffer.slice(0, idx);
      buffer = buffer.slice(idx + 2);
      const data = raw
        .split('\n')
        .filter((line) => line.startsWith('data:'))
        .map((line) => line.slice(5).trim())
        .join('');
      if (data) onEvent(JSON.parse(data));
    }
  }
}
