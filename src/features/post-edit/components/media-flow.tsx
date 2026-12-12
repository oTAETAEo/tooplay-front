import { useState } from 'react';
import { Modal } from 'react-native';

import { ToastProvider } from '@/shared/ui';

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
  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="fullScreen"
      onRequestClose={onClose}
    >
      <ToastProvider>
        <FlowBody remaining={remaining} postId={postId} onClose={onClose} onDone={onDone} />
      </ToastProvider>
    </Modal>
  );
}

function FlowBody({ remaining, postId, onClose, onDone }: Omit<MediaFlowProps, 'visible'>) {
  const [step, setStep] = useState<'pick' | 'edit'>('pick');
  const [selection, setSelection] = useState<LibrarySelection | undefined>(undefined);
  const [addingMore, setAddingMore] = useState(false);
  const [picked, setPicked] = useState<PickedMedia[]>([]);
  const [edits, setEdits] = useState<Record<string, EditState>>({});

  if (step === 'pick') {
    return (
      <PickStep
        remaining={remaining}
        initialSelection={selection}
        initialMultiple={addingMore || undefined}
        onClose={onClose}
        onNext={(nextPicked, nextSelection) => {
          setPicked(nextPicked);
          setSelection(nextSelection);
          setStep('edit');
        }}
      />
    );
  }
  return (
    <EditorStep
      items={picked}
      edits={edits}
      onEditsChange={setEdits}
      postId={postId}
      canAddMore={picked.length < remaining}
      onBack={() => {
        setEdits({});
        setAddingMore(false);
        setStep('pick');
      }}
      onAddMore={() => {
        setAddingMore(true);
        setStep('pick');
      }}
      onDone={onDone}
    />
  );
}
