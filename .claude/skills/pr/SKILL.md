---
name: pr
description: 타닥타닥 저장소에 Pull Request를 생성할 때 사용한다. 사용자가 "PR", "PR 올려줘", "PR 만들어줘", "풀리퀘스트", "풀 리퀘스트", "풀리퀘스트 작성", "풀리퀘"라고 하면 이 스킬을 사용한다.
---

# Pull Request

현재 브랜치의 변경으로 Pull Request를 생성한다.

- 제목 형식: `.claude/skills/commit/SKILL.md`
- 본문 구조: `.github/pull_request_template.md`
  - base가 `release/*`이면 `.github/PULL_REQUEST_TEMPLATE/release.md`

## 절차

### 1. base 결정

- 인자로 받은 브랜치를 base로 사용하며, 인자가 없으면 `main`을 사용한다
- `origin/<base>`가 있으면 그것을 기준으로 삼는다
- 현재 브랜치가 base면 생성할 변경이 없다고 보고하고 중단한다

### 2. 맥락 수집

- `git log origin/<base>..HEAD --oneline`: 커밋 메시지에서 변경 의도를 확인한다
- `git diff origin/<base>..HEAD --stat`: 변경 파일을 확인한다
- `DESIGN.md`, `SPEC.md`, `.claude` 변경에서 결정 사항과 명세에서 벗어난 부분을 확인한다

### 3. 크기 확인

- `sh .lefthook/check-work-scope.sh push`를 실행한다
- 목표를 초과하면 PR을 생성하기 전에 분할 방법을 제안한다. 설정, 리팩터 같은 준비 변경은 선행 PR로 분리한다
- 규칙: `.claude/rules/workflow/work-scope.md`

### 4. 명세 대조

- 자동 검사가 확인하지 않는 아래 항목을 코드와 대조하고, 불일치하면 PR을 생성하기 전에 보고한다
  - 상수를 변경했으면 `DESIGN.md`에서 그 값을 사용하는 표가 함께 수정되었는가. §5 겹침 검산의 개체 중심 반지름 하한 표와 §7 구간별 처리도 대상이다
  - 시계판에 개체를 추가했으면 `src/shared/lib/overlap.test.ts`의 원주 방향 검사에 새 개체의 쌍이 추가되었는가

### 5. 본문 작성

- 템플릿을 읽고 각 절을 diff와 커밋을 근거로 작성한다
- 확인되지 않은 내용은 추측하지 않고 사용자에게 질문한다
- diff, 커밋, 문서에서 확인할 수 있는 내용은 반복하지 않는다
- 작성할 내용이 없는 절은 비워 둔다
- 대화의 검토 과정과 후보 비교를 포함하지 않는다

### 6. 다이어그램(mermaid)

- 아래 항목이 변경에 포함될 때만 추가한다
  - 상태 기계: 전이가 셋 이상이고 잘못된 전이가 버그가 되는 것(예: 모드와 단계의 조합, `DESIGN.md` §8) → `stateDiagram-v2`
  - 여러 계층을 거치는 흐름: 앱, Live Activity, App Intent를 거치는 경로(예: 정지 버튼) → `sequenceDiagram`
  - 순서가 곧 규칙인 계산(예: `DESIGN.md` §7 계산 순서) → `flowchart`
- `DESIGN.md`, `SPEC.md`에 이미 다이어그램이 있으면 링크하고, 리뷰어가 diff를 읽기 전에 전체 구조를 파악하는 데 필요한 다이어그램 하나만 본문에 포함한다
- 레이어 구조도와 파일 나열형 다이어그램은 추가하지 않는다. 레이어 구조는 `.claude/rules`에, 파일 목록은 diff에 이미 있다

### 7. 제목과 라벨

- 가장 비중이 큰 변경으로 type을 결정한다
- 변경 유형에 맞는 라벨을 선택한다

### 8. 검증 상태

- 실기기에서 확인한 항목을 사용자에게 질문하고 답변을 그대로 기록한다
- Live Activity, 진동, 알림은 시뮬레이터에서 확인할 수 없다

### 9. 녹화

- 화면에 표시되는 내용이 변경된 PR에만 첨부한다
- 실기기에서 녹화하고 업로드한다

  ```sh
  .claude/skills/pr/scripts/record-demo.sh demo.mp4        # 실기기 녹화
  .claude/skills/pr/scripts/upload-attachment.sh demo.mp4  # 업로드 주소 출력
  ```

- 출력된 주소를 본문의 "스크린샷 / 데모" 절에 추가한다
- 업로드한 파일은 CDN에서 삭제할 수 없으므로 업로드 전에 관련 없는 내용이 녹화되었는지 확인한다

### 10. 확인 후 생성

- 제목, 본문, 라벨, 녹화 초안을 사용자에게 제시하고 승인받은 뒤에만 아래를 실행한다
  - 브랜치가 원격에 없으면 `git push -u origin <branch>`
  - `gh pr create --base <base> --title "…" --body "…" --assignee @me`
  - `gh pr edit --add-label <label>`
- 브랜치 이름의 TASK ID 번호로 WBS 행을 조회해 `PR` 속성에 PR 주소를 입력한다

### 11. CI 결과 확인

- `gh pr checks --json name`의 결과에 `check`가 나타날 때까지 확인한 뒤, `gh pr checks --watch`를 `run_in_background`로 실행한다
- 완료 알림을 받으면 `gh pr checks --json name,bucket,link`로 결과를 확인한다. `skipping`, `cancel`은 실패로 보지 않는다
  - 모두 통과: 결과를 한 줄로 보고한다
  - `link`가 `actions/runs/`를 포함하는 검사 실패: `runs/` 뒤의 run ID로 `gh run view <run ID> --log-failed`를 실행해 원인을 확인하고, 로컬에서 수정한 뒤 보고한다
  - 그 밖의 검사 실패: Chromatic 검사이므로 `link`와 함께 화면 변경 승인이 필요한지 사용자에게 확인을 요청한다
- 수정을 push한 뒤에는 이 단계를 다시 실행한다

## 규칙

- push, PR 생성, 라벨 부여 같은 외부 작업은 실행 전에 사용자 승인을 받는다
- GitHub 계정과 저장소 주소를 명령과 본문에 하드코딩하지 않는다
