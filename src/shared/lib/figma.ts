const FIGMA_FILE_URL = 'https://www.figma.com/design/qmtzKbnYAsTAXvn0CBbfo2/tadaktadak';

/**
 * Storybook `parameters.design`에 넣는 피그마 노드 항목
 *
 * @param name - Design 탭에 표시할 이름
 * @param nodeId - 피그마 노드 ID(`1:4315`)
 * @returns addon-designs가 임베드로 표시하는 피그마 노드 항목
 */
export const figmaDesign = (name: string, nodeId: string): { name: string; type: 'figma'; url: string } => ({
  name,
  type: 'figma',
  url: `${FIGMA_FILE_URL}?node-id=${nodeId.replaceAll(':', '-')}`,
});
