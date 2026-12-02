import { memo } from 'react';
import { Linking } from 'react-native';
import Constants from 'expo-constants';

import { showPrivacyOptions, usePrivacyOptionsRequired } from '@/entities/advertisement';
import { translate, useLanguage } from '@/entities/language';

import { DotModalRow } from '@/shared/ui/dot-modal';

const PRIVACY_POLICY_URL = 'https://hello-tadaktadak.vercel.app/privacy';

const openPrivacyPolicy = (): void => {
  // https 주소를 여는 앱이 없을 때만 실패해 알림 없이 무시함
  Linking.openURL(PRIVACY_POLICY_URL).catch(() => {});
};

type MoreListProps = {
  dotSize: number;
};

/**
 * 더보기 화면 목록
 *
 * @returns 앱 버전 행, 개인정보 처리방침 행, 개인정보 옵션이 필요하면 개인정보 옵션 행
 */
export const MoreList = memo(({ dotSize }: MoreListProps) => {
  const language = useLanguage();
  const isPrivacyOptionsRequired = usePrivacyOptionsRequired();

  return (
    <>
      <DotModalRow dotSize={dotSize} label={translate('more.appVersion', language)} value={Constants.expoConfig?.version} />
      <DotModalRow dotSize={dotSize} label={translate('more.privacyPolicy', language)} chevron testID="more-privacy-policy" onPress={openPrivacyPolicy} />
      {isPrivacyOptionsRequired ? (
        <DotModalRow dotSize={dotSize} label={translate('more.privacyOptions', language)} chevron testID="more-privacy-options" onPress={showPrivacyOptions} />
      ) : null}
    </>
  );
});

MoreList.displayName = 'MoreList';
