import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it, jest } from '@jest/globals';

// Jest에 Reanimated/worklets 네이티브 모듈 없음. 패키지 mock 사용
jest.mock('react-native-worklets', () => jest.requireActual('react-native-worklets/src/mock'));
jest.mock('react-native-reanimated', () => jest.requireActual('react-native-reanimated/mock'));

// storybook 패키지는 Jest 변환 대상이 아닌 ESM. useArgs mock 사용
jest.mock('storybook/preview-api', () => ({ useArgs: () => [{}, () => {}] }));

// import.meta.glob은 Vite 전용. Jest에서는 빈 객체 반환
const registry = (globalThis as { __ExpoImportMetaRegistry?: object }).__ExpoImportMetaRegistry;
Object.assign(globalThis, { __ExpoImportMetaRegistry: { ...registry, glob: () => ({}) } });

/** 도형 계산 함수의 스토리. 대응하는 피그마 노드 없음 */
const WITHOUT_DESIGN = new Set(['dot-shape/DotCells.stories.tsx']);

type StoryModule = Record<string, { parameters?: { design?: unknown[] } } | undefined>;

const storyFiles = readdirSync(__dirname, { withFileTypes: true })
  .filter((entry) => entry.isDirectory())
  .flatMap((dir) =>
    readdirSync(join(__dirname, dir.name))
      .filter((file) => file.endsWith('.stories.tsx'))
      .map((file) => `${dir.name}/${file}`),
  )
  .filter((file) => !WITHOUT_DESIGN.has(file));

const storiesWithoutDesign = (file: string): string[] => {
  const { default: meta, ...stories } = jest.requireActual<StoryModule>(`./${file}`);
  const metaDesign = meta?.parameters?.design;

  return Object.entries(stories)
    .filter(([, story]) => (story?.parameters?.design ?? metaDesign ?? []).length === 0)
    .map(([name]) => name);
};

describe('shared/ui 스토리', () => {
  it.each(storyFiles.map((file) => ({ file })))('$file의 모든 스토리에 피그마 노드가 연결되어 있다', ({ file }) => {
    expect(storiesWithoutDesign(file)).toEqual([]);
  });
});
