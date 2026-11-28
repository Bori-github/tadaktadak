import { View } from 'react-native';
import { type Meta, type StoryObj } from '@storybook/react-native-web-vite';

import { DotButton, DotButtonFace } from './DotButton';
import { BUTTON_SIZE_IN_DOTS } from '@/shared/constants';
import { figmaDesign } from '@/shared/lib';

import { PLAY_ICON } from '@/shared/ui/dot-icon';

const meta: Meta<typeof DotButton> = {
  component: DotButton,
  args: { dotSize: 2, icon: PLAY_ICON, disabled: false, onPress: () => {} },
};

export default meta;

export const Enabled: StoryObj<typeof DotButton> = {
  parameters: { design: [figmaDesign('모닥불', '1:4315'), figmaDesign('겨울', '704:67521')] },
};
// DotButtonFace의 Canvas가 position: absolute라 DotPressable과 같은 크기의 View로 레이아웃 영역 확보
export const Pressed: StoryObj<typeof DotButton> = {
  render: ({ dotSize, icon }) => (
    <View style={{ width: BUTTON_SIZE_IN_DOTS * dotSize, height: BUTTON_SIZE_IN_DOTS * dotSize }}>
      <DotButtonFace dotSize={dotSize} icon={icon} disabled={false} active />
    </View>
  ),
  parameters: { design: [figmaDesign('모닥불', '1:4316'), figmaDesign('겨울', '706:67891')] },
};
export const Disabled: StoryObj<typeof DotButton> = {
  args: { disabled: true },
  parameters: { design: [figmaDesign('모닥불', '1:4317'), figmaDesign('겨울', '704:67535')] },
};
