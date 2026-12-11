# Feature-Sliced Design (FSD)

## 공식 스킬

- 공통 기준은 공식 스킬 `.claude/skills/feature-sliced-design`(FSD v2.1)을 따르고, 공식 스킬과 이 문서가 다르면 이 문서를 따른다
- 공식 스킬 폴더가 없으면 `npx skills@1.10.1 install`로 `skills-lock.json`에 기록된 커밋을 복원한다

## 레이어

- 공식 스킬의 `pages/`는 `src/screens/`로 읽는다

## 같은 레이어 참조

- 같은 레이어의 다른 슬라이스는 `index.ts`를 통해서도 import하지 않으며, entities의 `@x` 표기도 사용하지 않는다

## Public API

- `shared/ui`는 세그먼트 index(`shared/ui/index.ts`) 없이 컴포넌트 폴더마다 index를 둔다

## 규칙과 강제

| 규칙                                                                 | 강제                          |
| -------------------------------------------------------------------- | ----------------------------- |
| import는 레이어 순서대로 묶는다                                      | `fsd/ordered-imports`         |
| 레이어 폴더 밖에 파일을 두지 않는다                                  | `boundaries/no-unknown-files` |
| `widgets/dial/ui/index.ts` 같은 중첩 배럴은 만들지 않는다            | `no-restricted-syntax`        |
| 와일드카드 re-export(`export * from`)를 사용하지 않는다              | `no-restricted-syntax`        |
| 슬라이스 내부 파일은 자기 슬라이스의 index 대신 상대 경로로 참조한다 | `boundaries/dependencies`     |

`pnpm lint`로 검사하며, 설정은 `eslint.config.js`에 있다.
