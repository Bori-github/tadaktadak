import { type JSX } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { type Meta, type StoryObj } from '@storybook/react-native-web-vite';

import { DOT_SIZE } from '@/shared/constants';
import { figmaDesign, usePalette } from '@/shared/lib';

import { ChevronIcon, LANGUAGE_ICON, MORE_ICON, VIBRATION_ICON, type RectIcon } from '@/shared/ui/dot-icon';
import { DotToggle } from '@/shared/ui/dot-toggle';

import { CONTENT_WIDTH } from './DotModal';
import { DotModalRow } from './DotModalRow';

type Trailing = 'valueChevron' | 'value' | 'chevron' | 'toggle';

type RowPreviewProps = { dotSize: number; icon?: RectIcon; label?: string; value?: string; trailing: Trailing };

const RowPreview = ({ dotSize, icon, label, value, trailing }: RowPreviewProps): JSX.Element => {
  const palette = usePalette();
  const scale = dotSize / DOT_SIZE;
  const fontSize = 16 * scale;
  const valueText = (marginRight: number) => <Text style={[styles.value, { color: palette.text.secondary, fontSize, marginRight }]}>{value}</Text>;

  return (
    <View style={{ width: CONTENT_WIDTH * scale }}>
      <DotModalRow dotSize={dotSize} icon={icon} onPress={trailing === 'toggle' ? undefined : () => {}}>
        {label === undefined ? null : <Text style={[styles.label, { color: palette.text.primary, fontSize }]}>{label}</Text>}
        {trailing === 'valueChevron' ? valueText(13 * scale) : null}
        {trailing === 'value' ? valueText(0) : null}
        {trailing === 'valueChevron' || trailing === 'chevron' ? <ChevronIcon dotSize={dotSize} style={styles.trailing} /> : null}
        {trailing === 'toggle' ? <DotToggle dotSize={dotSize} value onValueChange={() => {}} style={styles.trailing} /> : null}
      </DotModalRow>
    </View>
  );
};

const meta: Meta<typeof RowPreview> = {
  component: RowPreview,
  args: { dotSize: 2 },
};

export default meta;

type RowStory = StoryObj<typeof RowPreview>;

export const IconValueChevron: RowStory = {
  args: { icon: LANGUAGE_ICON, value: '시스템(기본)', trailing: 'valueChevron' },
  parameters: { design: [figmaDesign('모닥불', '855:101784'), figmaDesign('겨울', '855:101958')] },
};
export const IconToggle: RowStory = {
  args: { icon: VIBRATION_ICON, trailing: 'toggle' },
  parameters: { design: [figmaDesign('모닥불', '855:101788'), figmaDesign('겨울', '855:101962')] },
};
export const IconChevron: RowStory = {
  args: { icon: MORE_ICON, trailing: 'chevron' },
  parameters: { design: [figmaDesign('모닥불', '855:101792'), figmaDesign('겨울', '855:101966')] },
};
export const LabelValue: RowStory = {
  args: { label: '버전', value: '1.0.0', trailing: 'value' },
  parameters: { design: [figmaDesign('모닥불', '855:101879'), figmaDesign('겨울', '855:102061')] },
};
export const LabelChevron: RowStory = {
  args: { label: '개인정보처리방침', trailing: 'chevron' },
  parameters: { design: [figmaDesign('모닥불', '855:101907'), figmaDesign('겨울', '855:102089')] },
};

const styles = StyleSheet.create({
  label: {
    flex: 1,
  },
  value: {
    flex: 1,
    textAlign: 'right',
  },
  trailing: {
    marginLeft: 'auto',
  },
});
