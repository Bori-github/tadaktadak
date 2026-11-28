import { type Meta, type StoryObj } from '@storybook/react-native-web-vite';

import { DotButton } from './DotButton';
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
export const Disabled: StoryObj<typeof DotButton> = {
  args: { disabled: true },
  parameters: { design: [figmaDesign('모닥불', '1:4317'), figmaDesign('겨울', '704:67535')] },
};
