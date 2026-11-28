import { StyleSheet, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { type Decorator, type Meta, type StoryObj } from '@storybook/react-native-web-vite';

import { figmaDesign } from '@/shared/lib';

import { RoundDotButton } from '@/shared/ui/dot-button';
import { SOUND_ICON } from '@/shared/ui/dot-icon';
import { PortalHost } from '@/shared/ui/portal';

import { DotTooltip } from './DotTooltip';

const withPortalHost: Decorator = (Story) => (
  <GestureHandlerRootView style={styles.frame}>
    <SafeAreaProvider>
      <PortalHost>
        <View style={styles.center}>
          <Story />
        </View>
      </PortalHost>
    </SafeAreaProvider>
  </GestureHandlerRootView>
);

const meta: Meta<typeof DotTooltip> = {
  component: DotTooltip,
  args: {
    dotSize: 2,
    text: '모닥불 소리를\n켜고 끌 수 있어요',
    arrowDirection: 'up',
    arrowAlign: 'center',
    isVisible: true,
    onClose: () => {},
  },
  decorators: [withPortalHost],
  render: (args) => (
    <DotTooltip {...args}>
      <RoundDotButton dotSize={args.dotSize} icon={SOUND_ICON} onPress={() => {}} />
    </DotTooltip>
  ),
};

export default meta;

export const ArrowUp: StoryObj<typeof DotTooltip> = {
  parameters: { design: [figmaDesign('모닥불', '439:21761'), figmaDesign('겨울', '735:145188')] },
};
export const ArrowDown: StoryObj<typeof DotTooltip> = {
  args: { arrowDirection: 'down' },
  parameters: { design: [figmaDesign('모닥불', '439:21764'), figmaDesign('겨울', '735:145279')] },
};
export const ArrowLeft: StoryObj<typeof DotTooltip> = {
  args: { arrowDirection: 'left' },
  parameters: { design: [figmaDesign('모닥불', '439:21767'), figmaDesign('겨울', '735:145378')] },
};
export const ArrowRight: StoryObj<typeof DotTooltip> = {
  args: { arrowDirection: 'right' },
  parameters: { design: [figmaDesign('모닥불', '439:21770'), figmaDesign('겨울', '735:145474')] },
};
export const ArrowStart: StoryObj<typeof DotTooltip> = {
  args: { arrowAlign: 'start' },
  parameters: { design: [figmaDesign('모닥불', '439:20243'), figmaDesign('겨울', '735:145159')] },
};

const styles = StyleSheet.create({
  frame: {
    height: 400,
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
