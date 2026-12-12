import { INITIAL_EDIT, isEdited, type EditState } from './edit-state';

function edit(patch: Partial<EditState>): EditState {
  return { ...INITIAL_EDIT, ...patch };
}

describe('isEdited', () => {
  it('처음 상태는 편집하지 않은 것이다', () => {
    expect(isEdited(INITIAL_EDIT)).toBe(false);
  });

  it.each<[string, EditState]>([
    ['밝기', edit({ adjust: { ...INITIAL_EDIT.adjust, brightness: 10 } })],
    ['필터', edit({ filter: 'mono' })],
    ['비율', edit({ ratio: '1:1' })],
    ['90° 돌리기', edit({ rotate90: 1 })],
    ['기울기', edit({ straighten: 3 })],
    ['자르기', edit({ crop: { x: 0.1, y: 0, scale: 1 } })],
    [
      '레이어',
      edit({
        layers: [
          {
            id: 'a',
            kind: 'text',
            text: '안녕',
            color: 'white',
            transform: { x: 0.5, y: 0.5, scale: 1, rotation: 0 },
          },
        ],
      }),
    ],
  ])('%s를 바꾸면 편집한 것이다', (_, state) => {
    expect(isEdited(state)).toBe(true);
  });
});
