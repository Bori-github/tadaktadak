import { useState, type JSX } from 'react';
import { type Meta, type StoryObj } from '@storybook/react-native-web-vite';

import { DotToggle } from './DotToggle';
import { figmaDesign } from '@/shared/lib';

const ToggleWithState = ({ dotSize }: { dotSize: number }): JSX.Element => {
  const [value, setValue] = useState(false);

  return <DotToggle dotSize={dotSize} value={value} onValueChange={setValue} />;
};

const meta: Meta<typeof ToggleWithState> = {
  component: ToggleWithState,
  args: { dotSize: 2 },
};

export default meta;

export const Interactive: StoryObj<typeof ToggleWithState> = {
  parameters: {
    design: [figmaDesign('모닥불 켜짐', '143:660'), figmaDesign('모닥불 꺼짐', '143:661'), figmaDesign('겨울 켜짐', '735:144156'), figmaDesign('겨울 꺼짐', '735:144157')],
  },
};
