import { Redirect } from 'expo-router';

// TODO: 로그인 상태를 확인해서, 로그인돼 있으면 홈으로 보낸다.
export default function Index() {
  return <Redirect href="/login" />;
}
