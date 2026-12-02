import { type JSX, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Canvas } from '@shopify/react-native-skia';

import { DOT_SIZE } from '@/shared/constants';
import { usePalette } from '@/shared/lib';

import { ChevronIcon, RectIconShape, type RectIcon } from '@/shared/ui/dot-icon';

type DotModalRowProps = {
  dotSize: number;
  /** 행 왼쪽 끝 아이콘 */
  icon?: RectIcon;
  /** 행 왼쪽 라벨 텍스트 */
  label?: string;
  /** 행 오른쪽 값 텍스트 */
  value?: string;
  /** 행 오른쪽 끝 꺾쇠 아이콘 렌더링 여부 */
  chevron?: boolean;
  onPress?: () => void;
  testID?: string;
  children?: ReactNode;
};

export const DotModalRow = ({ dotSize, icon, label, value, chevron = false, onPress, testID, children }: DotModalRowProps): JSX.Element => {
  const palette = usePalette();
  const scale = dotSize / DOT_SIZE;
  const rowStyle = { height: 56 * scale, paddingHorizontal: 20 * scale };
  const fontSize = 16 * scale;

  const content = (
    <>
      {icon === undefined ? null : (
        <Canvas style={{ width: icon.boxSize * scale, height: icon.boxSize * scale }}>
          <RectIconShape icon={icon} left={0} top={0} dotSize={dotSize} color={palette.icon.default} />
        </Canvas>
      )}
      {label === undefined ? null : <Text style={[styles.label, { color: palette.text.primary, fontSize }]}>{label}</Text>}
      {value === undefined ? null : <Text style={[styles.value, { color: palette.text.secondary, fontSize, marginRight: chevron ? 13 * scale : 0 }]}>{value}</Text>}
      {chevron ? <ChevronIcon dotSize={dotSize} style={value === undefined ? styles.trailing : undefined} /> : null}
      {children}
    </>
  );

  if (onPress === undefined) {
    return (
      <View testID={testID} style={[styles.row, rowStyle]}>
        {content}
      </View>
    );
  }

  return (
    <Pressable testID={testID} accessibilityRole="button" style={[styles.row, rowStyle]} onPress={onPress}>
      {content}
    </Pressable>
  );
};

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  label: {
    flex: 1,
  },
  trailing: {
    marginLeft: 'auto',
  },
  value: {
    flexShrink: 1,
    marginLeft: 'auto',
    textAlign: 'right',
  },
});
