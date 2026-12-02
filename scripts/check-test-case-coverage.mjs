import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

const DATA_SOURCE_ID = '0650bde2-17d0-48a3-9522-b0508686acff';
const NOTION_VERSION = '2026-12-01';
const CODE_DIRECTORY = 'scripts/device-test';
const MANUAL_METHODS = ['사람', '적용 불가'];
const TEST_CASE_ID_PATTERN = /TC-[A-Z-]+-\d+/g;
// 본문 주석과 헬퍼 함수 인자의 TC ID는 제외하고 스크립트가 수행하는 케이스 목록만 읽음
const HEADER_PATTERN = /^# Test Cases:.*$/gm;
const QUERY_PROPERTIES = new URLSearchParams([
  ['filter_properties', 'TC ID'],
  ['filter_properties', '실행 방법'],
  ['filter_properties', '시나리오명'],
]);
const QUERY_URL = `https://api.notion.com/v1/data_sources/${DATA_SOURCE_ID}/query?${QUERY_PROPERTIES}`;

const token = process.env.NOTION_TOKEN;

if (!token) {
  console.error('환경변수 NOTION_TOKEN 없음');
  process.exit(1);
}

async function fetchActiveTestCases() {
  const testCases = [];
  let cursor;

  do {
    const response = await fetch(QUERY_URL, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Notion-Version': NOTION_VERSION,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        filter: { property: '케이스 상태', select: { equals: '활성' } },
        start_cursor: cursor,
      }),
    });

    if (!response.ok) {
      console.error(`Notion API ${response.status}: ${await response.text()}`);
      console.error(`조회한 속성: ${QUERY_PROPERTIES.getAll('filter_properties').join(', ')}`);
      process.exit(1);
    }

    const body = await response.json();

    for (const page of body.results) {
      testCases.push({
        id: page.properties['TC ID'].title.map((text) => text.plain_text).join(''),
        method: page.properties['실행 방법'].select?.name ?? null,
        scenario: page.properties['시나리오명'].rich_text.map((text) => text.plain_text).join(''),
      });
    }

    cursor = body.has_more ? body.next_cursor : undefined;
  } while (cursor);

  return testCases;
}

function collectReferences() {
  const references = new Map();

  const paths = execFileSync('git', ['ls-files', CODE_DIRECTORY], { encoding: 'utf8' }).split('\n').filter(Boolean);

  for (const path of paths) {
    for (const [header] of readFileSync(path, 'utf8').matchAll(HEADER_PATTERN)) {
      for (const [id] of header.matchAll(TEST_CASE_ID_PATTERN)) {
        references.set(id, [...(references.get(id) ?? []), path]);
      }
    }
  }

  return references;
}

function printList(title, rows) {
  console.log(`\n${title} (${rows.length})`);

  const idWidth = Math.max(0, ...rows.map(({ id }) => id.length));

  for (const { id, detail } of rows.toSorted((a, b) => a.id.localeCompare(b.id))) {
    console.log(`  ${id.padEnd(idWidth)}  ${detail}`);
  }
}

const testCases = await fetchActiveTestCases();
const references = collectReferences();
const activeIds = new Set(testCases.map(({ id }) => id));
const automatable = testCases.filter(({ method }) => !MANUAL_METHODS.includes(method));
const toRow = ({ id, scenario }) => ({ id, detail: scenario });

const linked = automatable.filter(({ id, method }) => method && references.has(id));
const methodUnset = automatable.filter(({ method }) => !method).map(toRow);
const missing = automatable.filter(({ id, method }) => method && !references.has(id)).map(toRow);
const inactiveReferences = [...references].filter(([id]) => !activeIds.has(id)).map(([id, paths]) => ({ id, detail: paths.join(', ') }));

console.log(`활성 케이스 ${testCases.length}개 중 자동 ${linked.length}개 연결, 확인 필요 ${methodUnset.length + missing.length}개, 정리 필요 ${inactiveReferences.length}개`);
printList('실행 방법 미설정', methodUnset);
printList('테스트 코드 없음', missing);
printList('활성 케이스가 아닌 TC ID 참조', inactiveReferences);

if (methodUnset.length + missing.length + inactiveReferences.length > 0) process.exitCode = 1;
