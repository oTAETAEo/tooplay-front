import { AppText, Screen } from '@/shared/ui';

// TODO: 홈 시안이 나오면 바꾼다. 지금은 로그인 후 도착 화면 자리만 잡아 둔다.
// 문구는 다국어 설정(i18next) 작업 때 키로 바꾼다.
export function HomeScreen() {
  return (
    <Screen>
      <AppText variant="l">홈</AppText>
    </Screen>
  );
}
