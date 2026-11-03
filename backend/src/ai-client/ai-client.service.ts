import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

export interface ChatTurn {
  role: 'user' | 'assistant';
  content: string;
}

export interface ChatStreamRequest {
  userId: string;
  userNickname: string;
  character: { id: string; name: string; persona: unknown; greeting: string | null };
  /** 친밀도 레벨 (1~10) — 말투 변화(존댓말 → 반말)의 기준 */
  intimacyLevel: number;
  history: ChatTurn[];
  message: string;
}

export type AiEvent =
  | { type: 'delta'; text: string }
  | { type: 'done'; stopReason: string | null }
  | { type: 'error'; message: string };

@Injectable()
export class AiClientService {
  private readonly baseUrl: string;
  private readonly internalKey: string;

  constructor(config: ConfigService) {
    this.baseUrl = config.get('AI_SERVICE_URL', 'http://localhost:8000');
    this.internalKey = config.getOrThrow('AI_INTERNAL_KEY');
  }

  /** AI 서버의 SSE 스트림을 이벤트 단위로 읽어 돌려준다 */
  async *streamChat(req: ChatStreamRequest, signal: AbortSignal): AsyncGenerator<AiEvent> {
    const res = await fetch(`${this.baseUrl}/v1/chat/stream`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Internal-Key': this.internalKey,
      },
      body: JSON.stringify({
        user_id: req.userId,
        user_nickname: req.userNickname,
        character: req.character,
        intimacy_level: req.intimacyLevel,
        history: req.history,
        message: req.message,
      }),
      signal,
    });
    if (!res.ok || !res.body) {
      throw new Error(`AI service responded ${res.status}`);
    }

    const decoder = new TextDecoder();
    let buffer = '';
    for await (const chunk of res.body) {
      buffer += decoder.decode(chunk as Uint8Array, { stream: true });
      let idx: number;
      while ((idx = buffer.indexOf('\n\n')) !== -1) {
        const raw = buffer.slice(0, idx);
        buffer = buffer.slice(idx + 2);
        const data = raw
          .split('\n')
          .filter((line) => line.startsWith('data:'))
          .map((line) => line.slice(5).trim())
          .join('');
        if (data) yield JSON.parse(data) as AiEvent;
      }
    }
  }
}
