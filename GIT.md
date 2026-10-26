# Git 규칙

## 브랜치 전략

```
prod ────●──────────────────●──────────●────────▶  운영 (배포된 코드)
          \                ↑ ↘        ↑ ↘
           \     release/1.2.0  \  hotfix/1.2.1 \
            \          ↑ ↘       \     ↑    ↘    \
dev ─────────●───●─────●───●──────●────●─────●────●──▶  개발 (다음 배포 대상)
                 ↑   ↑
      feature/chat-ui  feature/memory-search
```

| 브랜치 | 분기 원본 | 병합 대상 | 수명 | 용도 |
|---|---|---|---|---|
| `prod` | - | - | 영구 | **운영.** 실제 배포된 코드. 항상 배포 가능한 상태 유지 |
| `dev` | `prod` | - | 영구 | **개발.** 다음 릴리스에 들어갈 기능이 모이는 통합 브랜치 |
| `feature/*` | `dev` | `dev` | 기능 완료 시 삭제 | 새 기능, 개선, 일반 버그 수정 |
| `release/*` | `dev` | `prod` + `dev` | 배포 후 삭제 | 배포 준비 (QA, 버전 올리기, 막바지 버그 수정) |
| `hotfix/*` | `prod` | `prod` + `dev` | 배포 후 삭제 | 운영 장애 긴급 수정 |

### 공통 규칙

- `prod`, `dev` 에는 **직접 커밋/푸시하지 않는다.** 반드시 PR 로 병합한다.
- `prod` 로의 병합은 `release/*`, `hotfix/*` 브랜치만 가능하다.
- `prod` 에 병합되면 버전 태그(`v1.2.0`)를 붙인다.
- 병합이 끝난 작업 브랜치는 삭제한다.
- force push(`--force`)는 본인만 쓰는 작업 브랜치에서만 쓰고, `prod`/`dev` 에는 절대 쓰지 않는다.

### 브랜치 이름

`<타입>/<짧은-설명>`. 영어 소문자와 하이픈(-)만 사용하고, 이슈가 있으면 번호를 붙인다.

```
feature/character-avatar
feature/12-memory-search
release/1.2.0
hotfix/1.2.1
hotfix/chat-stream-timeout
```

## feature — 기능 개발

```bash
git switch dev && git pull
git switch -c feature/character-avatar

# 작업 & 커밋 ...
git push -u origin feature/character-avatar
gh pr create --base dev --title "feat(frontend): 캐릭터 아바타 업로드"
```

- PR 대상은 항상 `dev`.
- 작업 중 `dev` 가 앞서 나가면 `git rebase dev` 로 최신화한다 (이미 공유된 브랜치면 `git merge dev`).
- 병합 방식: **Squash merge** — `dev` 히스토리에는 기능 단위로 커밋 1개가 남는다.

## release — 배포 준비

```bash
git switch dev && git pull
git switch -c release/1.2.0
# 버전 올리기, QA 중 발견된 버그 수정만 커밋 (새 기능 금지)
git push -u origin release/1.2.0
gh pr create --base prod --title "release: v1.2.0"
```

`prod` 에 병합된 뒤:

```bash
git switch prod && git pull
git tag -a v1.2.0 -m "v1.2.0" && git push origin v1.2.0
# release 에서 고친 내용을 dev 에도 반영
gh pr create --base dev --head release/1.2.0 --title "chore: v1.2.0 변경사항 dev 반영"
```

- 병합 방식: **Merge commit** (`prod` ← `release`, `dev` ← `release`) — 릴리스 단위 기록을 남긴다.
- 버전은 [SemVer](https://semver.org/lang/ko/): 호환 깨지는 변경 `MAJOR`, 기능 추가 `MINOR`, 버그 수정 `PATCH`.

## hotfix — 운영 긴급 수정

```bash
git switch prod && git pull
git switch -c hotfix/1.2.1
# 최소한의 수정만 커밋
git push -u origin hotfix/1.2.1
gh pr create --base prod --title "fix: 채팅 스트림 타임아웃 (v1.2.1)"
```

`prod` 에 병합된 뒤 태그(`v1.2.1`)를 붙이고, **같은 수정을 반드시 `dev` 에도 병합**한다 (release 와 동일한 절차).
진행 중인 `release/*` 브랜치가 있다면 그쪽에도 반영한다.

## 커밋

### 메시지 형식 — [Conventional Commits](https://www.conventionalcommits.org/ko/)

```
<type>(<scope>): <제목>

<본문: 무엇을, 왜 바꿨는지 (선택)>

<꼬리말: 이슈 번호, BREAKING CHANGE 등 (선택)>
```

| type | 언제 |
|---|---|
| `feat` | 새 기능 |
| `fix` | 버그 수정 |
| `refactor` | 동작 변화 없는 코드 구조 개선 |
| `perf` | 성능 개선 |
| `docs` | 문서만 변경 |
| `test` | 테스트 추가/수정 |
| `chore` | 빌드, 의존성, 설정 등 기타 |
| `ci` | CI/CD 설정 |

**scope** 는 변경된 영역: `frontend`, `backend`, `ai`, `db`(Prisma 스키마/마이그레이션), `infra`(docker-compose 등). 여러 영역이면 생략한다.

```
feat(ai): 장기 기억 중복 저장 방지
fix(backend): 클라이언트 연결 종료 시 부분 응답 저장
chore(infra): PostgreSQL 18 로 업그레이드
feat(db)!: memories 임베딩 차원을 1536 으로 변경

BREAKING CHANGE: 기존 memories 데이터 재임베딩 필요
```

### 커밋 규칙

- 제목은 한국어, 50자 이내, 마침표 없이 명령형/요약형으로 쓴다.
- 커밋 하나에는 논리적 변경 하나만 담는다 (기능 + 리팩터링 섞지 않기).
- `.env`, API 키, `node_modules`, `backend/src/generated` 같은 생성물은 커밋하지 않는다.
- Prisma 스키마를 바꿨으면 생성된 마이그레이션 폴더를 **같은 커밋**에 포함한다.
- 커밋 전 확인: 해당 서비스 빌드가 통과하는지 (`docker compose build <서비스>`).

## 푸시

- 첫 푸시는 `git push -u origin <브랜치>` 로 upstream 을 설정한다.
- 푸시 전에 `git pull --rebase` 로 원격 변경을 먼저 반영한다.
- 원격에 푸시된 커밋을 rebase/amend 했다면 `git push --force-with-lease` 를 쓴다 (`--force` 대신). 작업 브랜치에서만 허용.
- 태그는 자동으로 올라가지 않으므로 `git push origin <태그>` 로 따로 푸시한다.

## PR

- 제목은 커밋 메시지 형식과 같게 쓴다 (squash 시 그대로 커밋 제목이 됨).
- 본문에는 **변경 내용 / 이유 / 테스트 방법** 을 적는다.
- 리뷰 승인 1명 이상 + 빌드 통과 후 병합한다.
