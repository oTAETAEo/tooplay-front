import {
  INITIAL_EDIT,
  TEXT_SIZE_MAX,
  TEXT_SIZE_MIN,
  clampTextSize,
  defaultTextStyle,
  isEdited,
  nextTextAlign,
  type EditState,
} from './edit-state';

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
            style: defaultTextStyle('#FFFFFF'),
            transform: { x: 0.5, y: 0.5, scale: 1, rotation: 0 },
          },
        ],
      }),
    ],
  ])('%s를 바꾸면 편집한 것이다', (_, state) => {
    expect(isEdited(state)).toBe(true);
  });
});

describe('글자 스타일', () => {
  it('새 글자는 흰색 기본 글꼴, 왼쪽 정렬, 배경 없이 기본 크기다', () => {
    expect(defaultTextStyle('#FFFFFF')).toEqual({
      color: '#FFFFFF',
      font: 'classic',
      align: 'left',
      background: false,
      size: 1,
    });
  });

  it('정렬 버튼은 녹화처럼 왼쪽 → 오른쪽 → 가운데 → 왼쪽으로 돈다', () => {
    expect(nextTextAlign('left')).toBe('right');
    expect(nextTextAlign('right')).toBe('center');
    expect(nextTextAlign('center')).toBe('left');
  });

  it('글자 크기는 범위 안으로 자른다', () => {
    expect(clampTextSize(0.1)).toBe(TEXT_SIZE_MIN);
    expect(clampTextSize(9)).toBe(TEXT_SIZE_MAX);
    expect(clampTextSize(1.4)).toBe(1.4);
  });
});
