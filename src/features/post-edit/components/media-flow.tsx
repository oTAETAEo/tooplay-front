import { useLayoutEffect, useRef, useState, type RefObject } from 'react';
import { useTranslation } from 'react-i18next';
import { Modal } from 'react-native';

import { ColorSchemeOverride } from '@/shared/theme';
import { ToastProvider } from '@/shared/ui';

import { confirmDiscard, hasEdits } from '../editor/discard';
import type { EditState } from '../editor/edit-state';
import { EditorStep } from '../editor/editor-step';
import type { LibrarySelection } from '../library-selection';
import type { PickedMedia } from '../types';
import { PickStep } from './pick-step';

type MediaFlowProps = {
  visible: boolean;
  /** 더 고를 수 있는 개수(4 − 글에 이미 있는 미디어 수) */
  remaining: number;
  postId: number;
  onClose: () => void;
  /** 편집까지 마친 파일(고른 순서). 편집한 사진은 새 JPEG, 나머지는 원본 */
  onDone: (picked: PickedMedia[]) => void;
};

/**
 * 사진·영상 더하기: 한 전체 화면 모달 안에서 고르기 → 편집 두 단계(인스타그램 새 게시물처럼).
 * 모달을 닫으면 상태를 모두 버린다(모달 안 컴포넌트가 내려간다).
 */
export function MediaFlow({ visible, remaining, postId, onClose, onDone }: MediaFlowProps) {
  // Android 뒤로는 모달이 받는다. 지금 단계에 맞는 뒤로(고르기 닫기 / 편집 버릴지 묻기)를 FlowBody가 넣는다
  const backRef = useRef<() => void>(onClose);
  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="fullScreen"
      testID="media-flow"
      onRequestClose={() => backRef.current()}
    >
      <ToastProvider>
        <FlowBody
          remaining={remaining}
          postId={postId}
          onClose={onClose}
          onDone={onDone}
          backRef={backRef}
        />
      </ToastProvider>
    </Modal>
  );
}

type FlowBodyProps = Omit<MediaFlowProps, 'visible'> & { backRef: RefObject<() => void> };

function FlowBody({ remaining, postId, onClose, onDone, backRef }: FlowBodyProps) {
  const { t } = useTranslation();
  const [step, setStep] = useState<'pick' | 'edit'>('pick');
  const [selection, setSelection] = useState<LibrarySelection | undefined>(undefined);
  const [addingMore, setAddingMore] = useState(false);
  const [picked, setPicked] = useState<PickedMedia[]>([]);
  const [edits, setEdits] = useState<Record<string, EditState>>({});

  // "+"로 다시 연 고르기의 닫기는 흐름을 닫지 않고 편집으로 돌아간다(고른 것과 편집을 남긴다)
  const closePick = () => {
    if (addingMore) {
      setAddingMore(false);
      setStep('edit');
    } else {
      onClose();
    }
  };
  const backToPick = () => {
    setEdits({});
    setAddingMore(false);
    setStep('pick');
  };
  const back =
    step === 'pick'
      ? closePick
      : () => (hasEdits(picked, edits) ? confirmDiscard(t, backToPick) : backToPick());
  useLayoutEffect(() => {
    backRef.current = back;
  });

  if (step === 'pick') {
    // 고르기 화면은 라이트·다크 상관없이 어둡게 그린다(인스타그램 새 게시물처럼). 편집 화면도 어둡다
    return (
      <ColorSchemeOverride scheme="dark">
        <PickStep
          remaining={remaining}
          initialSelection={selection}
          initialMultiple={addingMore || undefined}
          onClose={closePick}
          onNext={(nextPicked, nextSelection) => {
            setPicked(nextPicked);
            setSelection(nextSelection);
            setStep('edit');
          }}
        />
      </ColorSchemeOverride>
    );
  }
  return (
    // 편집 화면도 고르기 화면처럼 다크로 묶어 상태 표시줄 글자가 어두운 바탕 위에서 밝게 나오게 한다
    <ColorSchemeOverride scheme="dark">
      <EditorStep
        items={picked}
        edits={edits}
        onEditsChange={setEdits}
        postId={postId}
        canAddMore={picked.length < remaining}
        onBack={backToPick}
        onAddMore={() => {
          setAddingMore(true);
          setStep('pick');
        }}
        onDone={onDone}
      />
    </ColorSchemeOverride>
  );
}
