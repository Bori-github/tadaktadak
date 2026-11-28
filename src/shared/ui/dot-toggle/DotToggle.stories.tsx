import { type JSX } from 'react';
import { type Meta, type StoryObj } from '@storybook/react-native-web-vite';
import { useArgs } from 'storybook/preview-api';

import { figmaDesign } from '@/shared/lib';

import { DotToggle } from './DotToggle';

const meta: Meta<typeof DotToggle> = {
  component: DotToggle,
  args: { dotSize: 2, value: true },
  render: function Render(args): JSX.Element {
    const [, updateArgs] = useArgs();

    return <DotToggle {...args} onValueChange={(value) => updateArgs({ value })} />;
  },
};

export default meta;

export const On: StoryObj<typeof DotToggle> = {
  parameters: { design: [figmaDesign('모닥불', '143:660'), figmaDesign('겨울', '735:144156')] },
};
export const Off: StoryObj<typeof DotToggle> = {
  args: { value: false },
  parameters: { design: [figmaDesign('모닥불', '143:661'), figmaDesign('겨울', '735:144157')] },
};
