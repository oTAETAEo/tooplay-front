import { useEffect, useState } from 'react';
import { Dimensions, Keyboard, Platform, type KeyboardEvent } from 'react-native';

/**
 * 키보드가 화면 아래를 가린 높이. 키보드가 없으면 0.
 *
 * 댓글 시트의 입력 영역은 gorhom이 키보드 위로 올린다. 이 값은 키보드가 홈 인디케이터를 가렸는지 보고
 * 입력 영역 아래 여백(안전 영역 또는 작은 여백)을 고르는 데만 쓴다.
 * Android는 창 크기가 키보드만큼 줄어들어(adjustResize) 늘 0이다.
 */
export function useKeyboardInset(): number {
  const [inset, setInset] = useState(0);

  useEffect(() => {
    if (Platform.OS !== 'ios') return;
    const update = (event: KeyboardEvent) =>
      setInset(Math.max(0, Dimensions.get('window').height - event.endCoordinates.screenY));
    const show = Keyboard.addListener('keyboardWillShow', update);
    const hide = Keyboard.addListener('keyboardWillHide', () => setInset(0));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);

  return inset;
}
