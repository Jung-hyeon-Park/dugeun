# Dugeun 💗 — AI 연인 채팅 서비스

```
frontend (Next.js :3000) ──REST/SSE──▶ backend (NestJS :4000) ──SSE──▶ ai (FastAPI :8000) ──▶ Claude API
                                          │        │                      │
                                          ▼        ▼                      ▼
                                  PostgreSQL+pgvector ◀───────────────────┘ (장기 기억 검색/저장)
                                        Redis (rate limit, 최근 대화 캐시)
```

| 폴더 | 역할 |
|---|---|
| `frontend/` | Next.js 16 (App Router). 로그인, 캐릭터 목록/생성, 스트리밍 채팅 UI |
| `backend/` | NestJS 12 (ESM) + Prisma 7. 회원/JWT 인증, 캐릭터(JSONB persona), 대화·메시지 저장, rate limit, AI 응답 SSE 중계. **DB 스키마/마이그레이션의 주인** |
| `ai/` | FastAPI. 프롬프트 구성, Claude 스트리밍 호출, 장기 기억 추출·임베딩·검색 (pgvector) |
| `infra/postgres/init` | DB 최초 생성 시 확장(vector, pgcrypto) 설치 |

## 버전

| 구분 | 버전 |
|---|---|
| Node.js | 24 LTS (Krypton) |
| Python | 3.15 |
| PostgreSQL / pgvector | 18 / 0.8.7 |
| Redis | 8.10 |
| Next.js / React | 16.4 / 19.3 |
| NestJS | 12.2 |
| Prisma | 7.10 (`prisma.config.ts` + `@prisma/adapter-pg`) |
| TypeScript | frontend 7.0 / backend 6.0 |

> backend 가 TypeScript 6 인 이유: TS 7.0 은 `tsc` 실행 파일만 제공하고 Nest CLI 가 쓰는 컴파일러 API 가 없음 (7.1 에서 복귀 예정). 7.1 이 나오면 올리면 됩니다.
> Prisma Client 는 `backend/src/generated/prisma` 에 생성되며 (git 제외), 컨테이너 시작 시 자동으로 `prisma generate` 됩니다.

## 빠른 시작

```bash
cp .env.example .env          # ANTHROPIC_API_KEY 입력 (VOYAGE_API_KEY 는 선택)
docker compose up -d --build
```

- 웹: http://localhost:3000
- 백엔드: http://localhost:4000/health
- AI: http://localhost:8000/health · http://localhost:8000/docs

소스 폴더가 컨테이너에 마운트되어 있어서 세 서비스 모두 코드 수정 시 자동 리로드됩니다.
`package.json` / `requirements.txt` 를 바꿨다면 `docker compose up -d --build <서비스>` 로 다시 빌드하세요.

## 채팅 한 턴의 흐름

1. 프론트 → `POST /conversations/:id/messages` (응답은 `text/event-stream`)
2. 백엔드: Redis 로 분당 요청 제한 → 사용자 메시지 저장 → Redis 에 캐싱된 최근 30턴 + 캐릭터 persona 를 AI 서버로 전달
3. AI 서버: 이번 메시지로 pgvector 에서 관련 기억 검색 → 시스템 프롬프트(캐릭터 고정, 프롬프트 캐시) + 대화 + 맥락 메모(현재 시각·기억)로 Claude 스트리밍
4. 백엔드가 토큰을 그대로 프론트로 중계하고, 끝나면 assistant 메시지 저장
5. AI 서버는 응답 후 백그라운드로 "기억할 만한 사실"을 추출 → 임베딩 → `memories` 테이블에 저장 (중복 기억은 거리 기준으로 건너뜀)

## LLM 설정 (`.env`)

| 변수 | 기본값 | 설명 |
|---|---|---|
| `CLAUDE_MODEL` | `claude-opus-5-5` | 비용을 줄이려면 `claude-sonnet-5-5`, `claude-haiku-5-5` 로 바꿔 품질 비교 |
| `CLAUDE_EFFORT` | `low` | 채팅은 지연시간이 중요해서 low. 더 깊이 있는 답변이 필요하면 `medium` |
| `VOYAGE_API_KEY` | (빈 값) | 비우면 장기 기억만 꺼지고 채팅은 정상 동작 |

- 안전 분류기가 요청을 거절하면 서버 측 fallback(`fallbacks: "default"`)이 다른 모델로 자동 재시도합니다.
- 맥락 메모는 대화 끝의 `system` 메시지로 붙입니다. 이 기능을 지원하지 않는 모델(예: Claude Sonnet 5)로 바꾸면 400 이 나니 `ai/app/services/llm.py` 의 `to_api_messages` 를 수정하세요.

## DB

스키마: `backend/prisma/schema.prisma` — `users`, `characters`(persona JSONB), `conversations`, `messages`, `memories`(vector(1024) + HNSW 인덱스), `payments`, `user_withdrawals`(탈퇴 사유 — 개인 식별 정보 없이 보관)

```bash
# 스키마 수정 후 마이그레이션 생성
docker compose exec backend npx prisma migrate dev --name <이름>
# DB 콘솔
docker compose exec postgres psql -U dugeun -d dugeun
# 전부 초기화 (볼륨 삭제)
docker compose down -v
```

임베딩 모델을 바꿔 차원이 달라지면 `memories.embedding` 의 `vector(1024)` 도 마이그레이션으로 맞춰야 합니다.

## 다음 단계로 할 만한 것

- 결제: `payments` 테이블만 있음 → PG사(토스페이먼츠 등) 웹훅 연동
- 토큰 저장: 지금은 localStorage → 운영 시 httpOnly 쿠키 + refresh token 권장
- 운영 배포용 Dockerfile 분리 (frontend `next build`, backend `npm run start`)
