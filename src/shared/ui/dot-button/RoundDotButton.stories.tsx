import { type Meta, type StoryObj } from '@storybook/react-native-web-vite';

import { RoundDotButton } from './RoundDotButton';
import { figmaDesign } from '@/shared/lib';

import { SOUND_ICON } from '@/shared/ui/dot-icon';

const meta: Meta<typeof RoundDotButton> = {
  component: RoundDotButton,
  args: { dotSize: 2, icon: SOUND_ICON, disabled: false, onPress: () => {} },
};

export default meta;

export const Enabled: StoryObj<typeof RoundDotButton> = {
  parameters: { design: [figmaDesign('모닥불', '510:29121'), figmaDesign('겨울', '765:160298')] },
};
export const Disabled: StoryObj<typeof RoundDotButton> = {
  args: { disabled: true },
  parameters: { design: [figmaDesign('모닥불', '855:101465'), figmaDesign('겨울', '855:101565')] },
};
