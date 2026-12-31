import { AMBIENT_SOUND_TOOLTIP_DISMISSED_KEY } from '../api/ambientSoundStorage';

import { createDismissibleNotice } from '@/shared/lib';

const tooltip = createDismissibleNotice(AMBIENT_SOUND_TOOLTIP_DISMISSED_KEY);

/**
 * 기기에 저장된 배경음 버튼 안내 툴팁 닫기 기록을 읽어 적용. 앱 시작 시 1회 호출
 *
 * @returns 읽기가 끝나면 이행하는 프로미스
 */
export const restoreAmbientSoundTooltip = (): Promise<void> => tooltip.restore();

/**
 * 배경음 버튼 안내 툴팁을 숨기고 닫기 기록 저장
 *
 * @returns 없음
 */
export const dismissAmbientSoundTooltip = (): void => {
  tooltip.dismiss();
};

/**
 * 배경음 버튼 안내 툴팁 표시 여부 변경 시 리렌더링됨
 *
 * @returns 닫기 기록이 없으면 true
 */
export const useIsAmbientSoundTooltipVisible = (): boolean => tooltip.useIsVisible();
