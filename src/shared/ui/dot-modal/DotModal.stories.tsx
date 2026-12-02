import { StyleSheet, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { type Decorator, type Meta, type StoryObj } from '@storybook/react-native-web-vite';

import { figmaDesign } from '@/shared/lib';

import { DotModal } from './DotModal';
import { DotModalRow } from './DotModalRow';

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
      <DotModalRow dotSize={args.dotSize} label="버전" value="1.0.0" />
      <DotModalRow dotSize={args.dotSize} label="개인정보처리방침" chevron onPress={() => {}} />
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
});
