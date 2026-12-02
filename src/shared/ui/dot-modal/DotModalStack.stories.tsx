import { useState, type JSX } from 'react';
import { StyleSheet, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { type Meta, type StoryObj } from '@storybook/react-native-web-vite';

import { figmaDesign } from '@/shared/lib';

import { LANGUAGE_ICON, THEME_ICON, VIBRATION_ICON } from '@/shared/ui/dot-icon';
import { DotToggle } from '@/shared/ui/dot-toggle';

import { DotModalCheckRow } from './DotModalCheckRow';
import { DotModalRow } from './DotModalRow';
import { DotModalStack, type DotModalScreen } from './DotModalStack';

type ModalView = 'main' | 'language' | 'theme';

const LANGUAGES = ['시스템 설정', '한국어', 'English'];
const THEMES = ['모닥불', '겨울'];

const ModalStackPreview = ({ dotSize }: { dotSize: number }): JSX.Element => {
  const [language, setLanguage] = useState(LANGUAGES[0]);
  const [theme, setTheme] = useState(THEMES[0]);
  const [isVibrationEnabled, setVibrationEnabled] = useState(true);

  const screens: Record<ModalView, DotModalScreen<ModalView>> = {
    main: {
      render: ({ open }) => (
        <>
          <DotModalRow dotSize={dotSize} icon={LANGUAGE_ICON} value={language} chevron onPress={() => open('language')} />
          <DotModalRow dotSize={dotSize} icon={THEME_ICON} value={theme} chevron onPress={() => open('theme')} />
          <DotModalRow dotSize={dotSize} icon={VIBRATION_ICON}>
            <DotToggle dotSize={dotSize} value={isVibrationEnabled} style={styles.trailing} onValueChange={setVibrationEnabled} />
          </DotModalRow>
        </>
      ),
    },
    language: {
      render: () => (
        <>
          {LANGUAGES.map((option, index) => (
            <DotModalCheckRow
              key={option}
              dotSize={dotSize}
              name={option}
              description={index === 0 ? '지원하지 않는 언어는 영어로 표시' : undefined}
              checked={option === language}
              testID={option}
              onPress={() => setLanguage(option)}
            />
          ))}
        </>
      ),
    },
    theme: {
      render: () => (
        <>
          {THEMES.map((option) => (
            <DotModalCheckRow key={option} dotSize={dotSize} name={option} checked={option === theme} testID={option} onPress={() => setTheme(option)} />
          ))}
        </>
      ),
    },
  };

  return (
    <SafeAreaProvider>
      <View style={styles.frame}>
        <DotModalStack dotSize={dotSize} initial="main" screens={screens} onClose={() => {}} />
      </View>
    </SafeAreaProvider>
  );
};

const meta: Meta<typeof ModalStackPreview> = {
  component: ModalStackPreview,
  args: { dotSize: 2 },
};

export default meta;

export const Interactive: StoryObj<typeof ModalStackPreview> = {
  parameters: {
    design: [figmaDesign('모닥불 설정', '340:9308'), figmaDesign('모닥불 언어', '340:9312'), figmaDesign('겨울 설정', '735:144159'), figmaDesign('겨울 언어', '735:144223')],
  },
};

const styles = StyleSheet.create({
  frame: {
    height: 600,
  },
  trailing: {
    marginLeft: 'auto',
  },
});
