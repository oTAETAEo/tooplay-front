import { useCallback, useLayoutEffect, useRef } from 'react';

type Focusable = { focus: () => void };

const isFocusable = (node: unknown): node is Focusable =>
  typeof node === 'object' && node !== null && typeof (node as Focusable).focus === 'function';

/**
 * 글자색이 바뀌면(라이트 ↔ 다크) 여러 줄 입력창을 새로 만들게 하는 key와 연결 값.
 *
 * iOS(RN 0.88)의 여러 줄 TextInput(RCTUITextView)은 새 글자색을 앞으로 칠 글자에만 넣고, 이미 쓴 글자는
 * 글이 같으면 다시 칠하지 않는다(한국어 키보드에서는 글만 비교한다). 그래서 앱을 켠 채 모드를 바꾸면
 * 이미 쓴 글자가 예전 색으로 남아 새 바탕에서 거의 보이지 않는다. 한 줄 입력창은 글 전체에 새 색이 들어가니 쓰지 않는다.
 *
 * 글은 value로 들고 있어 새로 만들어도 남는다. 쓰던 중이었으면 새 입력창이 같은 커밋에서 바로 포커스를 받아
 * 키보드가 내려가지 않는다.
 *
 * 쓰는 쪽: `<TextInput key={key} ref={setInput} onFocus={onFocus} onBlur={onBlur} multiline />`
 */
export function useRecolorInput(color: string) {
  const input = useRef<Focusable | null>(null);
  const focused = useRef(false);
  const lastColor = useRef(color);

  useLayoutEffect(() => {
    if (lastColor.current === color) return;
    lastColor.current = color;
    // 사라진 입력창은 blur를 보내지 못하니, 포커스가 있었다는 기록이 남아 있다
    if (focused.current) input.current?.focus();
  }, [color]);

  // gorhom의 BottomSheetTextInput은 ref 타입이 TextInput 인스턴스가 아니라서 받은 값을 확인해 둔다
  const setInput = useCallback((node: unknown) => {
    input.current = isFocusable(node) ? node : null;
  }, []);
  const onFocus = useCallback(() => {
    focused.current = true;
  }, []);
  const onBlur = useCallback(() => {
    focused.current = false;
  }, []);

  return { key: color, setInput, onFocus, onBlur };
}
