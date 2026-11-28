import { StyleSheet, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { type Decorator, type Meta, type StoryObj } from '@storybook/react-native-web-vite';

import { figmaDesign } from '@/shared/lib';

import { RoundDotButton } from '@/shared/ui/dot-button';
import { SOUND_ICON } from '@/shared/ui/dot-icon';
import { type BubbleArrowAlign, type BubbleArrowDirection } from '@/shared/ui/dot-shape';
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

type TooltipStory = StoryObj<typeof DotTooltip>;

const tooltipStory = (arrowDirection: BubbleArrowDirection, arrowAlign: BubbleArrowAlign, campfireNodeId: string, winterNodeId: string): TooltipStory => ({
  args: { arrowDirection, arrowAlign },
  parameters: { design: [figmaDesign('모닥불', campfireNodeId), figmaDesign('겨울', winterNodeId)] },
});

export const UpStart = tooltipStory('up', 'start', '439:20243', '735:145159');
export const UpCenter = tooltipStory('up', 'center', '439:21761', '735:145188');
export const UpEnd = tooltipStory('up', 'end', '439:21762', '735:145217');
export const DownStart = tooltipStory('down', 'start', '439:21763', '735:145246');
export const DownCenter = tooltipStory('down', 'center', '439:21764', '735:145279');
export const DownEnd = tooltipStory('down', 'end', '439:21765', '735:145312');
export const LeftStart = tooltipStory('left', 'start', '439:21766', '735:145345');
export const LeftCenter = tooltipStory('left', 'center', '439:21767', '735:145378');
export const LeftEnd = tooltipStory('left', 'end', '439:21768', '735:145411');
export const RightStart = tooltipStory('right', 'start', '439:21769', '735:145441');
export const RightCenter = tooltipStory('right', 'center', '439:21770', '735:145474');
export const RightEnd = tooltipStory('right', 'end', '439:21771', '735:145507');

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
