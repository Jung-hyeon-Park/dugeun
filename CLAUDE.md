# CLAUDE.md

AI 연인 채팅 서비스. 모노레포: `frontend/`(Next.js) · `backend/`(NestJS) · `ai/`(FastAPI) + PostgreSQL(pgvector) · Redis, 전부 docker-compose 로 실행.
구조와 요청 흐름은 `README.md` 참고.

## Git / GitHub

**커밋, 푸시, 브랜치 생성/병합, PR, 태그, 릴리스 등 git·GitHub 관련 요청을 받으면 먼저 `GIT.md` 를 읽고 그 규칙(브랜치 전략, 커밋 메시지 형식, PR 절차)을 따른다.**

## 실행 & 확인

```bash
docker compose up -d --build                 # 전체 실행
docker compose up -d --build <서비스>         # 의존성(package.json, requirements.txt) 변경 후
docker compose logs -f <서비스>
docker compose build <서비스>                 # 빌드(타입체크) 통과 확인
docker compose exec backend npx prisma migrate dev --name <이름>   # 스키마 변경 후 마이그레이션 생성
```

로컬에는 Node 가 없다고 가정하고, npm/prisma 명령은 컨테이너 안에서 실행한다. 소스는 마운트되어 있어 코드 수정은 자동 리로드된다.

## 코드 규칙

### backend (NestJS 12, ESM)
- ESM 프로젝트: 상대 경로 import 에 반드시 `.js` 확장자를 붙인다 (`'../prisma/prisma.service.js'`).
- Prisma 7: 클라이언트는 `src/generated/prisma/client.js` 에서 import 한다 (`@prisma/client` 아님). 생성물이므로 직접 수정/커밋하지 않는다.
- TypeScript 는 6.x 유지 — TS 7.0 은 Nest CLI 가 쓰는 컴파일러 API 가 없어서 빌드가 깨진다.
- DB 스키마의 주인은 backend(Prisma)다. 테이블/컬럼은 `@@map`/`@map` 으로 snake_case 매핑 (ai 서비스가 같은 테이블을 SQL 로 직접 조회).

### 소셜 로그인 (backend `src/auth/social/`, frontend `src/lib/social.ts`)
- 흐름: `GET /auth/:provider` → 제공자 동의 화면 → `GET|POST /auth/:provider/callback` → 프론트 `/auth/callback?code=<일회용 코드>` → `POST /auth/exchange` 로 JWT 교환. 실패 시 `/login?error=<사유>&provider=<이름>`.
- 제공자 추가(Google, Apple 등): `OAuthProvider` 를 구현한 클래스를 만들고 `auth.module.ts` 의 `SOCIAL_PROVIDER_CLASSES` 에 추가, 프론트는 `SOCIAL_LOGINS` 와 로그인 화면의 `BUTTON_STYLE` 에 추가. 컨트롤러·DB 는 건드리지 않는다 (`SocialProvider` enum 에 없는 제공자만 마이그레이션 필요).
- Redirect URI 는 `<API_PUBLIC_URL>/auth/<provider>/callback` 으로 고정. 기존 회원 자동 연결은 제공자가 **인증한** 이메일일 때만.

### ai (FastAPI, Python 3.15)
- Claude 호출은 공식 `anthropic` SDK 만 사용. 기본 모델 `claude-opus-5-5`, 채팅은 스트리밍 + `effort: low`, 거절 대비 `fallbacks="default"`.
- 매 턴 바뀌는 값(시각, 기억)은 시스템 프롬프트가 아니라 대화 끝 `system` 메시지로 넣는다 — 시스템 프롬프트 캐시 유지.
- 기억 검색/추출 실패가 채팅을 막지 않도록 예외는 로그만 남기고 삼킨다.
- `memories.embedding` 은 `vector(1024)` (voyage-3.5). 임베딩 모델을 바꾸면 마이그레이션도 함께.

### frontend (Next.js 16, TypeScript 7)
- 백엔드 호출은 `src/lib/api.ts` 를 거친다. 채팅은 POST + SSE 를 `streamChat`(답장 다시 받기는 `streamRetry`)으로 파싱.
- 로그인이 필요한 화면은 `useRequireAuth()`(`src/lib/session.ts`)로 토큰 확인·401 처리. 탭 화면은 `AppShell`(모바일 하단 탭 / 데스크톱 사이드바).
- CSS Modules `composes` 는 한 단계만 이어진다 (Turbopack). 이미 `composes` 한 클래스를 다시 `composes` 하지 말고, 공통 속성은 묶음 선택자로 쓴다.

## 주의

- `.env` 와 API 키는 절대 커밋하지 않는다.
- `docker compose down -v` 는 DB 데이터를 지우므로 사용자 확인 없이 실행하지 않는다.
