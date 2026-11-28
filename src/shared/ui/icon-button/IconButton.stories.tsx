import { type Meta, type StoryObj } from '@storybook/react-native-web-vite';

import { createBackIcon, createCloseIcon } from './icons';
import { IconButton } from './IconButton';
import { figmaDesign } from '@/shared/lib';

const meta: Meta<typeof IconButton> = {
  component: IconButton,
  args: { dotSize: 2, icon: createCloseIcon, onPress: () => {} },
};

export default meta;

export const Close: StoryObj<typeof IconButton> = {
  parameters: { design: [figmaDesign('모닥불', '143:662'), figmaDesign('겨울', '855:101714')] },
};
export const Back: StoryObj<typeof IconButton> = {
  args: { icon: createBackIcon },
  parameters: { design: [figmaDesign('모닥불', '143:663'), figmaDesign('겨울', '855:101718')] },
};
