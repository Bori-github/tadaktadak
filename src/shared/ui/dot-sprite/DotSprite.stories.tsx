import { type JSX } from 'react';
import { type Meta, type StoryObj } from '@storybook/react-native-web-vite';
import { Canvas } from '@shopify/react-native-skia';

import { figmaDesign, usePalette } from '@/shared/lib';

import { DotSprite } from './DotSprite';
import {
  BONFIRE_COLD_7,
  BONFIRE_COLD_9,
  BONFIRE_HOT_A_7,
  BONFIRE_HOT_A_9,
  BONFIRE_HOT_B_7,
  BONFIRE_HOT_B_9,
  BULB_BIG_BLINK,
  BULB_BIG_OFF,
  BULB_BIG_ON,
  BULB_BLINK,
  BULB_OFF,
  BULB_ON,
  CAMPFIRE_SPRITE_COLORS,
  getSpriteColors,
  LOG_COLD,
  LOG_HOT_A,
  LOG_HOT_B,
  MARKER,
  SPARK_A,
  SPARK_B,
  SPARK_REST,
  WINTER_SPRITE_COLORS,
} from './sprites';

type DotSpritePreviewProps = { grid: readonly string[]; dotSize: number; colors?: Record<string, string | undefined> };

const DotSpritePreview = ({ grid, dotSize, colors }: DotSpritePreviewProps): JSX.Element => {
  const palette = usePalette();
  const width = (grid[0]?.length ?? 0) * dotSize;
  const height = grid.length * dotSize;

  return (
    <Canvas style={{ width, height }}>
      <DotSprite grid={grid} centerX={width / 2} centerY={height / 2} dotSize={dotSize} colors={colors ?? getSpriteColors(palette)} />
    </Canvas>
  );
};

const meta: Meta<typeof DotSpritePreview> = {
  component: DotSpritePreview,
  args: { dotSize: 2 },
};

export default meta;

type SpriteStory = StoryObj<typeof DotSpritePreview>;

const campfire = (grid: readonly string[], nodeId: string): SpriteStory => ({
  args: { grid, colors: CAMPFIRE_SPRITE_COLORS },
  parameters: { design: [figmaDesign('모닥불', nodeId)] },
});

const spark = (grid: readonly string[], nodeId: string): SpriteStory => ({
  args: { grid },
  parameters: { design: [figmaDesign('모닥불', nodeId)] },
});

const winter = (grid: readonly string[], nodeId: string): SpriteStory => ({
  args: { grid, colors: WINTER_SPRITE_COLORS },
  parameters: { design: [figmaDesign('겨울', nodeId)] },
});

export const LogCold = campfire(LOG_COLD, '1:4288');
export const LogHotA = campfire(LOG_HOT_A, '1:4289');
export const LogHotB = campfire(LOG_HOT_B, '1:4290');
export const BonfireCold9 = campfire(BONFIRE_COLD_9, '1:4291');
export const BonfireHotA9 = campfire(BONFIRE_HOT_A_9, '1:4292');
export const BonfireHotB9 = campfire(BONFIRE_HOT_B_9, '1:4293');
export const BonfireCold7 = campfire(BONFIRE_COLD_7, '1:4294');
export const BonfireHotA7 = campfire(BONFIRE_HOT_A_7, '1:4295');
export const BonfireHotB7 = campfire(BONFIRE_HOT_B_7, '1:4296');
export const SparkA = spark(SPARK_A, '1:4297');
export const SparkB = spark(SPARK_B, '3:2685');
export const SparkRest = spark(SPARK_REST, '1:4298');
export const BulbOff = winter(BULB_OFF, '691:65791');
export const BulbOn = winter(BULB_ON, '691:65982');
export const BulbBlink = winter(BULB_BLINK, '855:101739');
export const BulbBigOff = winter(BULB_BIG_OFF, '691:65983');
export const BulbBigOn = winter(BULB_BIG_ON, '691:65984');
export const BulbBigBlink = winter(BULB_BIG_BLINK, '855:101751');
export const Marker: SpriteStory = {
  args: { grid: MARKER },
  parameters: { design: [figmaDesign('모닥불', '1:4299')] },
};
