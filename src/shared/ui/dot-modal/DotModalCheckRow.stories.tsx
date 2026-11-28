import { type JSX } from 'react';
import { View } from 'react-native';
import { type Meta, type StoryObj } from '@storybook/react-native-web-vite';

import { DOT_SIZE } from '@/shared/constants';
import { figmaDesign } from '@/shared/lib';

import { CONTENT_WIDTH } from './DotModal';
import { DotModalCheckRow } from './DotModalCheckRow';

type CheckRowPreviewProps = { dotSize: number; name: string; description?: string; checked: boolean };

const CheckRowPreview = ({ dotSize, name, description, checked }: CheckRowPreviewProps): JSX.Element => (
  <View style={{ width: (CONTENT_WIDTH * dotSize) / DOT_SIZE }}>
    <DotModalCheckRow dotSize={dotSize} name={name} description={description} checked={checked} testID="check-row" onPress={() => {}} />
  </View>
);

const meta: Meta<typeof CheckRowPreview> = {
  component: CheckRowPreview,
  args: { dotSize: 2, name: '시스템(기본)', description: '지원하지 않는 언어는 영어로 표시', checked: true },
};

export default meta;

type CheckRowStory = StoryObj<typeof CheckRowPreview>;

export const CheckedWithDescription: CheckRowStory = {
  parameters: { design: [figmaDesign('모닥불', '855:101916'), figmaDesign('겨울', '855:102098')] },
};
export const UncheckedWithDescription: CheckRowStory = {
  args: { checked: false },
  parameters: { design: [figmaDesign('모닥불', '855:101950'), figmaDesign('겨울', '855:102132')] },
};
export const Checked: CheckRowStory = {
  args: { name: '한국어', description: undefined },
  parameters: { design: [figmaDesign('모닥불', '855:101933'), figmaDesign('겨울', '855:102115')] },
};
export const Unchecked: CheckRowStory = {
  args: { name: '한국어', description: undefined, checked: false },
  parameters: { design: [figmaDesign('모닥불', '855:101920'), figmaDesign('겨울', '855:102102')] },
};
