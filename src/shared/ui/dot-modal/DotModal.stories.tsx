import { type JSX } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { type Decorator, type Meta, type StoryObj } from '@storybook/react-native-web-vite';

import { DOT_SIZE } from '@/shared/constants';
import { figmaDesign, usePalette } from '@/shared/lib';

import { ChevronIcon } from '@/shared/ui/dot-icon';

import { DotModal } from './DotModal';
import { DotModalRow } from './DotModalRow';

const MoreRows = ({ dotSize }: { dotSize: number }): JSX.Element => {
  const palette = usePalette();
  const fontSize = 16 * (dotSize / DOT_SIZE);

  return (
    <>
      <DotModalRow dotSize={dotSize}>
        <Text style={[styles.label, { color: palette.text.primary, fontSize }]}>버전</Text>
        <Text style={{ color: palette.text.secondary, fontSize }}>1.0.0</Text>
      </DotModalRow>
      <DotModalRow dotSize={dotSize} onPress={() => {}}>
        <Text style={[styles.label, { color: palette.text.primary, fontSize }]}>개인정보처리방침</Text>
        <ChevronIcon dotSize={dotSize} />
      </DotModalRow>
    </>
  );
};

const withSafeArea: Decorator = (Story) => (
  <SafeAreaProvider>
    <View style={styles.frame}>
      <Story />
    </View>
  </SafeAreaProvider>
);

const meta: Meta<typeof DotModal> = {
  component: DotModal,
  args: { dotSize: 2, onClose: () => {} },
  decorators: [withSafeArea],
  render: (args) => (
    <DotModal {...args}>
      <MoreRows dotSize={args.dotSize} />
    </DotModal>
  ),
  parameters: { design: [figmaDesign('모닥불', '340:9314'), figmaDesign('겨울', '735:144255')] },
};

export default meta;

export const WithBack: StoryObj<typeof DotModal> = { args: { onBack: () => {} } };

const styles = StyleSheet.create({
  frame: {
    height: 600,
  },
  label: {
    flex: 1,
  },
});
