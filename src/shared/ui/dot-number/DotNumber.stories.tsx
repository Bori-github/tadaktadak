import { type JSX } from 'react';
import { type Meta, type StoryObj } from '@storybook/react-native-web-vite';
import { Canvas } from '@shopify/react-native-skia';

import { figmaDesign, usePalette, type Palette } from '@/shared/lib';

import { DotNumber } from './DotNumber';
import { dotNumberSize } from './glyph';

type Usage = 'focus' | 'rest' | 'numeral';

const COLOR_OF: Record<Usage, (palette: Palette) => string> = {
  focus: (palette) => palette.focus.text,
  rest: (palette) => palette.rest.text,
  numeral: (palette) => palette.focus.numeral,
};

type DotNumberPreviewProps = { text: string; dotSize: number; glyphScale: number; usage: Usage };

const DotNumberPreview = ({ text, dotSize, glyphScale, usage }: DotNumberPreviewProps): JSX.Element => {
  const palette = usePalette();
  const { widthInDots, heightInDots } = dotNumberSize(text, glyphScale);
  const width = widthInDots * dotSize;
  const height = heightInDots * dotSize;

  return (
    <Canvas style={{ width, height }}>
      <DotNumber text={text} centerX={width / 2} centerY={height / 2} color={COLOR_OF[usage](palette)} dotSize={dotSize} glyphScale={glyphScale} />
    </Canvas>
  );
};

const meta: Meta<typeof DotNumberPreview> = {
  component: DotNumberPreview,
  args: { dotSize: 2, glyphScale: 1 },
};

export default meta;

export const FocusClock: StoryObj<typeof DotNumberPreview> = {
  args: { text: '25:00', glyphScale: 3, usage: 'focus' },
  parameters: { design: [figmaDesign('모닥불', '1:4300')] },
};
export const RestClock: StoryObj<typeof DotNumberPreview> = {
  args: { text: '05:00', usage: 'rest' },
  parameters: { design: [figmaDesign('모닥불', '1:4324')] },
};
export const Numeral: StoryObj<typeof DotNumberPreview> = {
  args: { text: '55', usage: 'numeral' },
  parameters: { design: [figmaDesign('모닥불', '1:4323'), figmaDesign('겨울', '855:102238')] },
};
