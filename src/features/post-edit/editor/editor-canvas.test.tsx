import { render, screen } from '@testing-library/react-native';

import { INITIAL_EDIT } from './edit-state';
import { EditorCanvas } from './editor-canvas';

const box = { width: 360, height: 480 };

test('작업본 사진을 만드는 동안 도는 표시를 보인다', async () => {
  await render(
    <EditorCanvas
      image={null}
      state={INITIAL_EDIT}
      box={box}
      fonts={null}
      look={{} as never}
      onCropChange={() => {}}
    />,
  );

  expect(screen.getByTestId('editor-canvas-loading')).toBeOnTheScreen();
});
