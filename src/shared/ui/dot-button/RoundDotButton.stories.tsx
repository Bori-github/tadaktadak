import { type Meta, type StoryObj } from '@storybook/react-native-web-vite';

import { RoundDotButton } from './RoundDotButton';
import { figmaDesign } from '@/shared/lib';

import { NOTIFICATION_OFF_ICON, SETTINGS_ICON, SOUND_ICON, SOUND_OFF_ICON } from '@/shared/ui/dot-icon';

const meta: Meta<typeof RoundDotButton> = {
  component: RoundDotButton,
  args: { dotSize: 2, icon: SOUND_ICON, disabled: false, onPress: () => {} },
};

export default meta;

export const Settings: StoryObj<typeof RoundDotButton> = {
  args: { icon: SETTINGS_ICON },
  parameters: { design: [figmaDesign('모닥불', '143:440'), figmaDesign('겨울', '704:67547')] },
};
export const SettingsDisabled: StoryObj<typeof RoundDotButton> = {
  args: { icon: SETTINGS_ICON, disabled: true },
  parameters: { design: [figmaDesign('모닥불', '143:550'), figmaDesign('겨울', '706:67903')] },
};
export const NotificationOff: StoryObj<typeof RoundDotButton> = {
  args: { icon: NOTIFICATION_OFF_ICON },
  parameters: { design: [figmaDesign('모닥불', '49:179'), figmaDesign('겨울', '711:76090')] },
};
export const Sound: StoryObj<typeof RoundDotButton> = {
  parameters: { design: [figmaDesign('모닥불', '408:5508'), figmaDesign('겨울', '704:67638')] },
};
export const SoundDisabled: StoryObj<typeof RoundDotButton> = {
  args: { disabled: true },
  parameters: { design: [figmaDesign('모닥불', '855:101465'), figmaDesign('겨울', '855:101565')] },
};
export const SoundOff: StoryObj<typeof RoundDotButton> = {
  args: { icon: SOUND_OFF_ICON },
  parameters: { design: [figmaDesign('모닥불', '408:5576'), figmaDesign('겨울', '706:67994')] },
};
