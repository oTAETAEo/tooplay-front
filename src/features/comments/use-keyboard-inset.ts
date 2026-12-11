import { useEffect, useState } from 'react';
import { Dimensions, Keyboard, Platform, type KeyboardEvent } from 'react-native';

/**
 * 키보드가 화면 아래를 가린 높이. 키보드가 없으면 0.
 *
 * formSheet 안에서는 KeyboardAvoidingView가 시트 위치를 잘못 재서 아무것도 밀어 올리지 못한다.
 * 시트는 늘 화면 아래에 붙어 있으니, 화면 아래에서 키보드 윗변까지를 재서 아래 영역을 그만큼 올린다.
 * Android는 창 크기가 키보드만큼 줄어들어(adjustResize) 따로 올릴 필요가 없다.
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
