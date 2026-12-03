import { type ComponentProps } from 'react';
import { View } from 'react-native';
import { type Decorator, type Meta, type StoryObj } from '@storybook/react-native-web-vite';

import { DOT_SIZE } from '@/shared/constants';
import { figmaDesign } from '@/shared/lib';

import { LANGUAGE_ICON, MORE_ICON, VIBRATION_ICON } from '@/shared/ui/dot-icon';
import { DotToggle } from '@/shared/ui/dot-toggle';

import { CONTENT_WIDTH } from './DotModal';
import { DotModalRow } from './DotModalRow';

const withContentWidth: Decorator<ComponentProps<typeof DotModalRow>> = (Story, { args }) => (
  <View style={{ width: CONTENT_WIDTH * ((args.dotSize ?? DOT_SIZE) / DOT_SIZE) }}>
    <Story />
  </View>
);

const meta: Meta<typeof DotModalRow> = {
  component: DotModalRow,
  args: { dotSize: 2, onPress: () => {} },
  decorators: [withContentWidth],
};

export default meta;

type RowStory = StoryObj<typeof DotModalRow>;

export const IconValueChevron: RowStory = {
  args: { icon: LANGUAGE_ICON, value: '시스템(기본)', chevron: true },
  parameters: { design: [figmaDesign('모닥불', '855:101784'), figmaDesign('겨울', '855:101958')] },
};
export const IconToggle: RowStory = {
  args: { icon: VIBRATION_ICON, onPress: undefined },
  render: (args) => (
    <DotModalRow {...args}>
      <DotToggle dotSize={args.dotSize} value onValueChange={() => {}} />
    </DotModalRow>
  ),
  parameters: { design: [figmaDesign('모닥불', '855:101788'), figmaDesign('겨울', '855:101962')] },
};
export const IconChevron: RowStory = {
  args: { icon: MORE_ICON, chevron: true },
  parameters: { design: [figmaDesign('모닥불', '855:101792'), figmaDesign('겨울', '855:101966')] },
};
export const IconChevronSelected: RowStory = {
  args: { icon: MORE_ICON, chevron: true, selected: true },
  parameters: { design: [figmaDesign('모닥불', '855:101792'), figmaDesign('겨울', '855:101966')] },
};
export const LabelValue: RowStory = {
  args: { label: '버전', value: '1.0.0', onPress: undefined },
  parameters: { design: [figmaDesign('모닥불', '855:101879'), figmaDesign('겨울', '855:102061')] },
};
export const LabelChevron: RowStory = {
  args: { label: '개인정보처리방침', chevron: true },
  parameters: { design: [figmaDesign('모닥불', '855:101907'), figmaDesign('겨울', '855:102089')] },
};
