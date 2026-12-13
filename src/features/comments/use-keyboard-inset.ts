import { useEffect, useState } from 'react';
import { Dimensions, Keyboard, Platform, type KeyboardEvent } from 'react-native';

/**
 * 키보드가 화면 아래를 가린 높이. 키보드가 없으면 0.
 *
 * 댓글 시트의 입력 영역은 KeyboardSyncedFooter가 키보드를 프레임마다 따라 올린다. 이 값은 목록 끝을
 * 키보드 높이만큼 더 비워, 마지막 댓글이 키보드와 입력 영역 뒤에 가리지 않게 하는 데 쓴다.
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
