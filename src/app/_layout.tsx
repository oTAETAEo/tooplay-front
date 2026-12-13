import { QueryClientProvider } from '@tanstack/react-query';
import { useFonts } from 'expo-font';
import { Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useState } from 'react';
import { LogBox, StyleSheet } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import { useSessionStore } from '@/features/auth/session-store';
import { connectAuthToApiClient, restoreSession } from '@/features/auth/token-store';
import { connectHomeToPostEdits, connectHomeToPostRemovals } from '@/features/home/queries';
import { PushWatcher } from '@/features/notifications/components/push-watcher';
import { WorkoutDoneWatcher } from '@/features/notifications/components/workout-done-watcher';
import { connectPostDetailToPostEdits } from '@/features/post-detail/queries';
import {
  connectProfileToPostEdits,
  connectProfileToPostRemovals,
} from '@/features/profile/queries';
import {
  connectShokToFollowChanges,
  connectShokToPostEdits,
  connectShokToPostRemovals,
} from '@/features/shok/queries';
import { AppSplash } from '@/features/splash/app-splash';
import { queryClient } from '@/shared/api/query-client';
import {
  connectShokTilesToPostEdits,
  connectShokTilesToPostRemovals,
} from '@/shared/api/shok-tiles';
import { setupI18n } from '@/shared/i18n';
import { colors, fontAssets, navigationTheme, radius, useTheme } from '@/shared/theme';
import { PostProcessingWatcher, ToastProvider } from '@/shared/ui';

// 네이티브 스플래시가 저절로 사라지지 않게 잡아 둔다. AppSplash가 준비되면 직접 내린다.
SplashScreen.preventAutoHideAsync();
// API 클라이언트가 로그인 토큰을 쓰게 연결한다(ADR-0002).
connectAuthToApiClient();
// 기기 언어로 문구와 Accept-Language를 정한다(ADR-0005).
setupI18n();
// 프로필, 팔로우 목록에서 바꾼 팔로우를 쇽 화면의 팔로우 버튼에도 맞춘다(기능끼리는 서로 import하지 못한다).
connectShokToFollowChanges(queryClient);
// 메뉴 시트에서 아카이브하거나 지운 글을 모든 목록에서 뺀다(기능끼리는 서로 import하지 못한다).
connectHomeToPostRemovals(queryClient);
connectShokToPostRemovals(queryClient);
connectProfileToPostRemovals(queryClient);
connectShokTilesToPostRemovals(queryClient);
// 수정 화면에서 고친 글을 모든 목록과 글 상세에서 다시 받는다(새 미디어가 있으면 처리가 끝난 뒤).
connectHomeToPostEdits(queryClient);
connectShokToPostEdits(queryClient);
connectPostDetailToPostEdits(queryClient);
connectProfileToPostEdits(queryClient);
connectShokTilesToPostEdits(queryClient);
// gorhom 바텀시트가 Reanimated 4에서 무시되는 의존성 배열을 넘겨 경고가 계속 뜬다(동작에는 영향 없음).
// 개발 화면의 경고 토스트가 댓글 입력창을 가리므로 이 경고만 숨긴다.
LogBox.ignoreLogs(['[Reanimated] Dependencies should only be used on the web']);

// 프로필 선택 시트(가입, 편집)가 함께 쓰는 formSheet 옵션.
// 시트가 내용 아래에 더하는 안전 영역도 시트 바탕색(surface)으로 칠한다
function optionSheetOptions(surface: string) {
  return {
    presentation: 'formSheet',
    sheetAllowedDetents: 'fitToContents',
    sheetGrabberVisible: true,
    sheetCornerRadius: radius.lg,
    contentStyle: { backgroundColor: surface },
  } as const;
}

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts(fontAssets);
  const status = useSessionStore((state) => state.status);
  const [splashDone, setSplashDone] = useState(false);
  // 편집 화면의 선택 시트는 기기 설정(라이트/다크)을 따른다
  const { colors: themeColors, scheme } = useTheme();
  const handleSplashFinish = useCallback(() => setSplashDone(true), []);

  // 스플래시 동안 키체인의 리프레시 토큰으로 로그인 상태를 복구한다.
  useEffect(() => {
    restoreSession();
  }, []);

  // 폰트를 못 불러와도 앱은 띄운다(기본 폰트로 표시됨).
  const ready = (fontsLoaded || fontError != null) && status !== 'restoring';
  const signedIn = status === 'signedIn';
  // 스택과 탭이 화면 뒤에 칠하는 바탕색. 가입 흐름은 라이트로 고정이라(ADR-0005) 로그인 전에는 라이트다
  const navTheme = navigationTheme(signedIn ? scheme : 'light');

  return (
    // gorhom 바텀시트(댓글 시트)가 끌기 제스처를 받으려면 앱 전체를 감싸야 한다
    <GestureHandlerRootView style={styles.root}>
      <QueryClientProvider client={queryClient}>
        <StatusBar style="auto" />
        <ThemeProvider value={navTheme}>
          <ToastProvider>
            {/* 새 미디어로 고친 글이 처리 중이면 끝날 때까지 상태를 묻는다(수정 화면은 저장하면 바로 닫힌다) */}
            {signedIn && <PostProcessingWatcher />}
            {/* 새 운동이 저장됐는지 앱을 열 때, 앞으로 돌아올 때, 홈으로 돌아올 때 확인해 시트를 띄운다(ADR-0014).
            시트는 네이티브 모달이라 스플래시(아래 AppSplash) 위에 뜨므로 스플래시가 끝난 뒤에 돈다 */}
            {ready && signedIn && splashDone && <WorkoutDoneWatcher />}
            {/* 푸시(FCM, ADR-0015). 로그인하면 권한을 묻고 토큰을 등록하고, 로그아웃하면 기기의 토큰을 지운다.
            권한 창과 누른 푸시의 화면 이동이 스플래시 위에 뜨지 않게 스플래시가 끝난 뒤에 돈다 */}
            {ready && splashDone && <PushWatcher signedIn={signedIn} />}
            {ready && (
              // 로그인 상태가 바뀌면 막힌 화면이 스스로 첫 번째로 열 수 있는 화면으로 바뀐다(SDK 58).
              // 로그인하면 홈((tabs)의 index), 로그아웃하면 login. 중간에 Redirect 화면을 두면 이동이 두 번 보인다.
              <Stack screenOptions={{ headerShown: false }}>
                <Stack.Protected guard={signedIn}>
                  {/* 탭 화면들. 첫 탭(홈)이 앱의 첫 경로("/")라 로그인 상태면 앱을 열 때 바로 나온다 */}
                  <Stack.Screen name="(tabs)" />
                  {/* 피드의 댓글 버튼으로 여는 댓글 시트. 처음엔 70%, 끝까지 늘릴 수 있다.
                  iOS 26의 formSheet는 70% 높이에서 화면 가장자리에서 떠 보여서, 투명한 화면 위에
                  gorhom 바텀시트를 직접 그린다(ADR-0008). 시트가 스스로 올라오고 내려가므로 화면 전환 애니메이션은 끈다 */}
                  <Stack.Screen
                    name="post/[postId]/comments"
                    options={{ presentation: 'transparentModal', animation: 'none' }}
                  />
                  {/* 글의 ⋮ 버튼으로 여는 메뉴 시트(수정·아카이브·영구 삭제, 남의 글은 신고). 높이는 카드 수에 맞춘다.
                    iOS 26의 formSheet는 짧은 시트를 가장자리에서 띄워 작게 그려서, 댓글 시트처럼 투명한 화면 위에
                    gorhom 바텀시트를 그린다(ADR-0008) */}
                  <Stack.Screen
                    name="post/[postId]/menu"
                    options={{ presentation: 'transparentModal', animation: 'none' }}
                  />
                  {/* 메뉴 시트의 "수정하기"로 여는 글 수정. 탭 위에 쌓여 오른쪽에서 밀려 들어온다.
                    미디어 줄의 칸을 옆으로 끌어 순서를 바꾸므로 화면 전체 끌기 뒤로 가기를 끈다 */}
                  <Stack.Screen
                    name="post/[postId]/edit"
                    options={{ animation: 'slide_from_right', fullScreenGestureEnabled: false }}
                  />
                  {/* 피드 글을 눌러 여는 글 상세. 보통 쌓이는 화면이다.
                  iOS 26부터는 화면 아무 데서나 옆으로 끌면 뒤로 가서, 지도를 옮기거나 그래프를 눌러 끌 때 화면이
                  따라 밀린다. 화면 전체 끌기를 끄고 왼쪽 가장자리에서 끄는 기본 뒤로 가기만 남긴다 */}
                  <Stack.Screen
                    name="post/[postId]/index"
                    options={{ fullScreenGestureEnabled: false }}
                  />
                  {/* 프로필 숫자로 여는 팔로워·팔로잉·친구 목록. 탭을 옆으로 넘기므로 글 상세처럼
                  화면 전체 끌기 뒤로 가기를 끄고 왼쪽 가장자리에서 끄는 뒤로 가기만 남긴다 */}
                  <Stack.Screen name="follows" options={{ fullScreenGestureEnabled: false }} />
                  {/* 글 작성자를 눌러 여는 프로필. 인스타그램처럼 탭 위에 쌓여 탭 바를 가리고 오른쪽에서 밀려 들어온다.
                  안드로이드 기본 전환은 아래에서 떠오르므로 iOS와 같게 오른쪽에서 밀어 넣는다.
                  지도가 없으니 iOS 26의 화면 아무 데서나 옆으로 밀어 뒤로 가기를 그대로 둔다 */}
                  <Stack.Screen
                    name="user/[userId]/index"
                    options={{ animation: 'slide_from_right' }}
                  />
                  {/* 남의 프로필 숫자로 여는 그 회원의 팔로우 목록. 프로필처럼 오른쪽에서 밀려 들어오고,
                  내 목록처럼 탭을 옆으로 넘기므로 화면 전체 끌기 뒤로 가기를 끈다 */}
                  <Stack.Screen
                    name="user/[userId]/follows"
                    options={{ animation: 'slide_from_right', fullScreenGestureEnabled: false }}
                  />
                  {/* 새 운동이 저장되면 뜨는 운동 기록 등록 완료 시트. 글 메뉴 시트처럼 투명한 화면 위에
                  gorhom 바텀시트를 내용 높이로 그린다(ADR-0014, ADR-0008) */}
                  <Stack.Screen
                    name="workout-done"
                    options={{ presentation: 'transparentModal', animation: 'none' }}
                  />
                  {/* 홈 종으로 여는 알림 화면. 탭 위에 쌓여 오른쪽에서 밀려 들어온다.
                  인스타그램처럼 화면 아무 데서나 오른쪽으로 끌면 뒤로 간다. 줄은 왼쪽으로만 밀어 열고,
                  닫힌 줄은 오른쪽 끌기를 가져가지 않아 서로 부딪히지 않는다 */}
                  <Stack.Screen name="notifications" options={{ animation: 'slide_from_right' }} />
                  {/* 검색 탭의 "모두 보기"로 여는 최근 검색 목록. 탭 위에 쌓여 오른쪽에서 밀려 들어온다 */}
                  <Stack.Screen name="search/recent" options={{ animation: 'slide_from_right' }} />
                  {/* 검색 탭 격자에서 연 쇽 이어 보기. 탭 위에 쌓여 탭 바를 가리고 오른쪽에서 밀려 들어온다.
                  지도가 없으니 iOS 26의 화면 아무 데서나 옆으로 밀어 뒤로 가기를 그대로 둔다 */}
                  <Stack.Screen name="shok/[postId]" options={{ animation: 'slide_from_right' }} />
                  {/* 프로필 탭의 "프로필 편집"으로 여는 화면. 탭 위에 쌓여 오른쪽에서 밀려 들어오고,
                  공개 범위 같은 선택은 가입 화면과 같은 시트로 고른다 */}
                  <Stack.Screen
                    name="profile-edit/index"
                    options={{ animation: 'slide_from_right' }}
                  />
                  <Stack.Screen
                    name="profile-edit/[option]"
                    options={optionSheetOptions(themeColors.surface)}
                  />
                </Stack.Protected>
                <Stack.Protected guard={!signedIn}>
                  <Stack.Screen name="login" />
                  {/* 신규 회원은 로그인 뒤 약관에 동의해야 가입이 끝난다(아직 로그인 전 상태) */}
                  <Stack.Screen name="terms/index" />
                  <Stack.Screen
                    name="terms/[type]"
                    options={{
                      presentation: 'formSheet',
                      sheetAllowedDetents: [1],
                      sheetGrabberVisible: true,
                      sheetCornerRadius: radius.lg,
                    }}
                  />
                  {/* 약관 동의 다음 단계. 가입완료를 누르면 로그인 상태가 되어 홈으로 넘어간다 */}
                  <Stack.Screen name="profile-setup/index" />
                  {/* 가입 흐름은 라이트로 고정이라 기기 설정과 상관없이 라이트 색을 쓴다(ADR-0005) */}
                  <Stack.Screen
                    name="profile-setup/[option]"
                    options={optionSheetOptions(colors.light.surface)}
                  />
                </Stack.Protected>
              </Stack>
            )}
          </ToastProvider>
        </ThemeProvider>
        {!splashDone && <AppSplash ready={ready} onFinish={handleSplashFinish} />}
      </QueryClientProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({ root: { flex: 1 } });
