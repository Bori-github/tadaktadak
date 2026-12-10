# Feature-Sliced Design (FSD)

## 공식 스킬

- 공통 기준은 공식 스킬 `.claude/skills/feature-sliced-design`(FSD v2.1)을 따르고, 공식 스킬과 이 문서가 다르면 이 문서를 따른다
- 공식 스킬 폴더가 없으면 `npx skills@1.10.1 install`로 `skills-lock.json`에 기록된 커밋을 복원한다

## 레이어

- 공식 스킬의 `pages/`는 `src/screens/`로 읽는다

## 같은 레이어 참조

- 같은 레이어의 다른 슬라이스는 `index.ts`를 통해서도 import하지 않으며, entities의 `@x` 표기도 사용하지 않는다

## Public API

- 와일드카드 re-export를 금지한다 (export * from ... 사용 불가)
- 슬라이스 내부 파일 간 참조는 상대 경로를 사용한다. (자기 슬라이스의 index를 참조하지 않는다)
- `widgets/dial/ui/index.ts` 같은 중첩 배럴은 만들지 않는다
- `shared/ui`는 세그먼트 index(`shared/ui/index.ts`) 없이 컴포넌트 폴더마다 index를 둔다

## 규칙과 강제

| 규칙                                                  | 강제                            |
| ----------------------------------------------------- | ------------------------------- |
| 위 레이어만 아래 레이어를 import한다                  | `fsd/forbidden-imports`         |
| 같은 레이어의 다른 슬라이스를 import하지 않는다       | `fsd/no-cross-slice-dependency` |
| 슬라이스와 세그먼트는 public API(`index.ts`)로만 연다 | `fsd/no-public-api-sidestep`    |
| 레이어를 넘는 import는 `@/` 별칭을 사용한다           | `fsd/no-relative-imports`       |
| import는 레이어 순서대로 묶는다                       | `fsd/ordered-imports`           |
| 레이어 폴더 밖에 파일을 두지 않는다                   | `boundaries/no-unknown-files`   |
| 슬라이스 안을 세그먼트로 나눈다                       | `boundaries/no-unknown-files`   |

`pnpm lint`로 검사하며, 설정은 `eslint.config.js`에 있다.
