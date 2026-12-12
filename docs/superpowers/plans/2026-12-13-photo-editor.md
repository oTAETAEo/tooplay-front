# 사진 편집기 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 글 수정의 사진·영상 더하기를 고르기 → 편집(텍스트, 운동 기록 스티커, 필터, 수정, 비율) → 글 수정 흐름으로 만든다.

**Architecture:** 고르기와 편집은 한 RN 모달 안의 두 단계다. 사진마다 순수 객체 `EditState`를 두고, 화면 캔버스와 파일 만들기가 같은 Skia 그리기 컴포넌트(`EditedPhoto`)로 그린다. 편집한 사진만 "다음"에서 JPEG로 굳혀 1단계 `PickedMedia`로 넘긴다.

**Tech Stack:** `@shopify/react-native-skia` 2.14.0, `expo-image-manipulator` ~58.0.16(방향·HEIC 맞추고 줄이기), `expo-file-system` ~58.0.18(`new File(Paths.cache, name).write(bytes)`), react-native-gesture-handler, reanimated, TanStack Query, i18next.

**Spec:** [docs/superpowers/specs/2026-12-13-photo-editor-design.md](../specs/2026-12-13-photo-editor-design.md)

## Global Constraints

- 브랜치 `feat/photo-editor`(`feat/post-edit` 위). main에 커밋하지 않는다.
- 의존 방향 `app → features → shared`. 편집기는 `src/features/post-edit/editor/`. post-detail을 import하지 않는다.
- 색 값 금지, `useTheme()` 토큰만. 편집 화면은 테마와 상관없이 `mediaColors`. 새 색은 `tokens.ts`의 `mediaColors`에 이름을 만든다.
- 문구는 `postEdit.json`의 `editor`(ko, ja 함께). 숫자는 `{{n}}` 보간, `formatCount`·`formatDistanceKm`.
- 결과: 편집한 사진만 JPEG 품질 0.9, 긴 변 `min(원본, 2160)`. 20MB 넘으면 품질 0.75로 한 번 더. 편집 안 한 사진·영상은 원본 그대로.
- 비율: `original`, `1:1`, `4:5`, `16:9`(이 순서). 슬라이더 -100~100(조도 0~100), 기울기 ±45°.
- 필터 8개(이 순서): `normal`, `fade`, `fadeWarm`, `fadeCool`, `mono`, `vivid`, `warm`, `cool`.
- 테스트: RNTL v14(`await render`, `userEvent`), Query 클라이언트 `retry:false, gcTime:Infinity`, `afterEach clear()`. Skia를 그리는 파일(`edited-photo.tsx`, `skia-photo.ts`, `render-photo.ts`, `editor-canvas.tsx`)은 컴포넌트 테스트에서 목으로 바꾼다.
- 끝내기 전 `npm run typecheck`, `npm run lint`, `npm run format:check`, `npm test`.

## Review Focus

1. **고른 사진이 HEIC이거나 EXIF로 돌아가 있음** → 편집 화면과 결과가 바로 선 방향이어야 한다. `skia-photo.ts`가 manipulator로 JPEG 작업본을 만든다(Task 5 테스트: manipulator를 resize와 JPEG 저장으로 부른다).
2. **편집 안 한 사진** → 다시 압축하지 않고 원본 `PickedMedia` 그대로(Task 5 `finishEditing` 테스트).
3. **영상이 섞인 선택** → 편집 화면에서 영상이면 도구 줄이 꺼지고, 다음에서 원본 그대로(Task 6 테스트).
4. **경로나 기록이 없는 글** → 경로 스티커가 없고, 기록을 못 받으면 오버레이 칸이 꺼진다(Task 2, Task 9 테스트).
5. **편집 중 X / 시트 취소** → 시트를 연 뒤 바꾼 것만 되돌리고, X는 편집이 있으면 묻는다(Task 6, Task 7 테스트).

---

### Task 1: 편집 상태, 색 행렬, 틀 계산(순수 함수)

**Files:**

- Create: `src/features/post-edit/editor/edit-state.ts`, `color-matrix.ts`, `geometry.ts` (+ 각 `.test.ts`)

**Interfaces (Produces):**

- `type AspectRatio = 'original' | '1:1' | '4:5' | '16:9'`, `ASPECT_RATIOS: AspectRatio[]`
- `type AdjustKey = 'lux' | 'brightness' | 'contrast' | 'saturation' | 'warmth'`, `ADJUST_KEYS`
- `type FilterName = 'normal' | 'fade' | 'fadeWarm' | 'fadeCool' | 'mono' | 'vivid' | 'warm' | 'cool'`, `FILTERS`
- `type TextLayer = { id; kind:'text'; text; color: TextColor; transform }`, `type StickerLayer = { id; kind:'sticker'; style: StickerStyle; transform }`, `type StickerStyle = 'card' | 'route' | 'distance'`, `type LayerTransform = { x; y; scale; rotation }`(x, y는 틀 안 비율 0~1, 가운데 0.5)
- `type EditState = { ratio; crop: { x; y; scale }; rotate90: 0|1|2|3; straighten; adjust: Record<AdjustKey, number>; filter; layers: (TextLayer|StickerLayer)[] }`
- `INITIAL_EDIT: EditState`, `isEdited(state): boolean`
- `buildColorMatrix(adjust, filter): number[]`(길이 20), `IDENTITY_MATRIX`
- `frameSize(ratio, image: Size, box: Size): Size`(box 안에 맞는 틀), `minCoverScale(image: Size, frame: Size, rotate90, straighten): number`, `clampCrop(crop, image, frame, rotate90, straighten): crop`, `outputSize(frame: Size, sourceLongEdge: number): Size`

- [ ] **Step 1: 테스트 쓰기**
  - `isEdited(INITIAL_EDIT)`는 false, `adjust.brightness=10`, `filter='mono'`, `ratio='1:1'`, 레이어 하나, `rotate90=1`이면 각각 true.
  - `buildColorMatrix(INITIAL.adjust,'normal')`은 `IDENTITY_MATRIX`. brightness 100이면 RGB 오프셋 > 0, -100이면 < 0. saturation -100이면 세 행이 같다(회색). `mono`는 세 행이 같다. 모든 값이 유한수.
  - `frameSize('1:1',{w:4000,h:3000},{w:360,h:400})` → `{360,360}`. `'original'`은 이미지 비율, `'16:9'`는 360×202.5.
  - `minCoverScale`: 틀과 이미지 비율이 같고 회전 없으면 1. straighten 45°면 1보다 크다. rotate90=1이면 가로·세로를 바꿔 계산.
  - `clampCrop`: scale이 최소보다 작으면 최소로, x·y는 틀 밖이 비지 않는 범위로 자른다.
  - `outputSize({w:360,h:450}, 4032)` → 긴 변 2160, 비율 4:5 유지. 원본 긴 변이 1000이면 긴 변 1000.
- [ ] **Step 2: 실패 확인** `npx jest src/features/post-edit/editor` → 모듈 없음으로 실패
- [ ] **Step 3: 구현** 행렬은 4×5 행 우선. 밝기는 RGB 오프셋(±0.25), 대비는 0.5 중심 배율(0.5~1.5), 채도는 휘도(0.2126, 0.7152, 0.0722) 기준 섞기(0~2), 따뜻함은 R +, B −(±0.1), 조도는 밝기 +0.12·대비 +0.15·채도 +0.1에 비례. 필터 값은 이름에 맞게 정한다. `buildColorMatrix`는 조정 행렬들을 곱한 뒤 필터를 곱한다.
- [ ] **Step 4: 통과 확인** 같은 명령 → PASS
- [ ] **Step 5: 커밋** `편집 상태와 색 행렬, 틀 계산을 둠`

### Task 2: 운동 기록 읽기와 스티커 문구, 숫자 형식을 shared로

**Files:**

- Create: `src/shared/lib/workout-format.ts`(+test) ← `features/post-detail/format.ts`의 `formatDuration`, `formatPace`를 옮김. post-detail은 여기서 import(테스트도 옮김)
- Modify: `src/features/post-edit/api.ts`(+test), `queries.ts`(+test), `types.ts`
- Create: `src/features/post-edit/editor/sticker-text.ts`(+test)

**Interfaces (Produces):**

- `type PostWorkout = { type: 'Cycling'|'Running'|null; distanceKm: number|null; movingTimeSec: number|null; elevGainM: number|null; avgPaceMinPerKm: number|null; route: LatLng[] | null }`
- `getPostWorkout(postId): Promise<PostWorkout>` — `GET /api/v1/post/{id}/detail`의 `activity.stats`(distance, moving_time, elev_gain, avg_pace)와 `map.encoded_polyline`(decodePolyline, 2점 미만이면 null)
- `postEditKeys.workout(postId)`, `usePostWorkout(postId, enabled)`
- `stickerLines(workout, t): { card: { label; value }[]; distance: string | null }` — 카드는 거리·운동 시간·(러닝이면 평균 페이스, 아니면 고도), 값 없는 칸은 뺀다
- `availableStickers(workout | undefined): StickerStyle[]` — 기록 없으면 `[]`, 경로 없으면 `route` 뺌, 거리 없으면 `distance` 뺌

- [ ] **Step 1: 테스트** api: 응답에서 네 값과 경로를 꺼낸다, activity null이면 모두 null. 스티커: 사이클링 카드 = [거리, 운동 시간, 고도], 러닝 = [거리, 운동 시간, 평균 페이스], 거리 `formatDistanceKm` + `km`, 시간 `formatDuration`, 페이스 `formatPace`. `availableStickers` 세 경우.
- [ ] **Step 2: 실패 확인** → [ ] **Step 3: 구현** → [ ] **Step 4: 통과 확인**(post-detail 테스트 포함 `npx jest src/features/post-detail src/features/post-edit src/shared/lib`)
- [ ] **Step 5: 커밋** `스티커에 쓸 글의 운동 기록을 읽고, 시간·페이스 형식을 shared로 올림`

### Task 3: 고르기 화면을 녹화처럼(다음, 선택, 접히는 미리보기, 날짜, ⤢)

**Files:**

- Modify: `media-library.ts`(+test: `LibraryAsset.creationTime` ms), `library-selection.ts`(+test), `components/media-picker.tsx`(+test), `components/library-tile.tsx`, 문구

**Interfaces:**

- `toggleLibrarySelection(state, asset, limit, multiple: boolean)` — `multiple=false`면 누른 한 장으로 바꾼다(`selected=[asset]`, previewId=asset.id)
- `collapseToPreview(state): LibrarySelection` — 여러 장 → 한 장 바꿀 때 미리보기 한 장만 남김(없으면 빈 선택)
- `MediaPicker` 대신 고르기 단계 컴포넌트 `PickStep({ remaining, initialSelection, onClose, onNext(picked: PickedMedia[], assets: LibraryAsset[], selection) })`. "다음"에서 `pickLibraryMedia`로 확인, 뺀 것은 모달 안 토스트, 남은 것이 0이면 머문다

- [ ] **Step 1: 테스트**
  - 한 장 모드: 칸 A, B를 누르면 B 하나만 선택. "선택"을 누르면 여러 장 모드(번호), 다시 누르면 미리보기 한 장만.
  - "다음"(이름 `editor.next`)은 고른 것이 없으면 꺼짐. 누르면 `onNext`에 확인을 통과한 것만, 크기 초과는 토스트 `postEdit.media.tooLarge`.
  - 스크롤하면 날짜 띄우기: `onScroll` 뒤 `formatDate(creationTime)` 문구가 보인다.
  - ⤢ 버튼(`editor.fitPreview`)을 누르면 미리보기 `contentFit`이 contain ↔ cover.
- [ ] **Step 2~4**: 실패 확인 → 구현(미리보기 접기: 격자 `Animated.FlatList`의 스크롤 값으로 미리보기를 `translateY`·높이 줄이고, 앨범 줄은 머리 아래 고정. 날짜는 보이는 첫 칸, 손 뗀 뒤 1초에 숨김) → 통과
- [ ] **Step 5: 커밋** `고르기 화면을 녹화처럼 맞춤(다음, 한 장/여러 장 선택, 접히는 미리보기, 날짜, 채우기 전환)`

### Task 4: 모달 흐름(고르기 ↔ 편집)과 글 수정 화면 연결

**Files:**

- Create: `components/media-flow.tsx`(+test) — `MediaFlow({ visible, remaining, postId, onClose, onDone(picked: PickedMedia[], rejected) })`. 상태 `step: 'pick' | 'edit'`, 고른 것, 편집 상태들(`Record<key, EditState>`)
- Modify: `post-edit-screen.tsx`(+test) — `MediaPicker` 대신 `MediaFlow`. `media-picker.tsx` 삭제(`PickStep`으로 옮김)

- [ ] **Step 1: 테스트** 고르기 → 다음 → 편집 단계(편집 화면 목). 편집 `+` → 고르기 단계, 앞서 고른 것 유지. 편집 다음 → `onDone`. 글 수정 화면 테스트는 1단계 추가 테스트를 이 흐름으로 고친다(편집 단계는 그대로 다음).
- [ ] **Step 2~4** → [ ] **Step 5: 커밋** `고르기와 편집을 한 모달의 두 단계로 잇고 글 수정 화면에 붙임`

### Task 5: Skia 그리기, 작업본 읽기, 파일 만들기

**Files:**

- Create: `editor/edited-photo.tsx`(Skia 요소: 이미지, 회전·기울기·자르기 행렬, `ColorMatrix`, 레이어), `editor/skia-photo.ts`, `editor/render-photo.ts`(+test, Skia·manipulator·file-system 목), `editor/finish-editing.ts`(+test)
- Modify: `jest.setup.ts`? 하지 않는다. 테스트마다 목.

**Interfaces:**

- `type EditorFonts = { regular: SkTypeface; bold: SkTypeface }` — `useTypeface(require('@/assets/fonts/PretendardJP-*.otf'))`로 읽는다. 글자 크기는 프레임 너비 비율로 `Skia.Font(typeface, size)`를 만든다.
- `EditedPhoto({ image: SkImage; state; frame: Size; fonts: EditorFonts; workout?: PostWorkout })` — 화면과 파일이 같이 쓴다. 레이어 크기는 `frame.width` 기준 비율이라 해상도와 상관없다.
- `loadWorkingImage(uri): Promise<{ uri; width; height }>` — `ImageManipulator.manipulate(uri).resize(긴 변 2160 이하일 때만)` → `renderAsync()` → `saveAsync({ format: JPEG, compress: 1 })`. `useSkiaImage(uri)`는 `Skia.Data.fromURI` → `MakeImageFromEncoded`.
- `renderEditedPhoto({ image, state, frame, sourceLongEdge, fonts, workout }): Promise<PickedMedia>` — `drawAsImage(<EditedPhoto … frame={outputSize}/>, outputSize)` → `encodeToBytes(JPEG, 90)` → 20MB 넘으면 75로 다시 → `new File(Paths.cache, 'edited-<uuid>.jpg').write(bytes)` → `{ type:'PHOTO', uri, fileName, contentType:'image/jpeg', contentLength, previewUri: uri }`
- `finishEditing(items: { media: PickedMedia; state?: EditState }[], render): Promise<PickedMedia[]>` — `isEdited`인 사진만 render, 나머지는 그대로, 순서 유지

- [ ] **Step 1: 테스트** finishEditing: 편집 안 한 것은 그대로(같은 객체), 편집한 것만 render 호출, 순서 유지. render-photo: 품질 90으로 인코딩, 20MB 넘으면 75로 한 번 더, 파일 이름 `.jpg`, contentType `image/jpeg`. loadWorkingImage: 긴 변 4032면 resize 2160, 1000이면 resize 없이 JPEG 저장.
- [ ] **Step 2~4** → [ ] **Step 5: 커밋** `편집한 사진을 Skia로 그려 JPEG로 만드는 부분을 둠`

### Task 6: 편집 화면 뼈대

**Files:**

- Create: `editor/editor-step.tsx`(+test), `editor/editor-canvas.tsx`(Skia `Canvas` + 끌기·확대 제스처 → `crop`), `editor/editor-toolbar.tsx`, `editor/editor-thumbnails.tsx`
- Modify: `shared/ui/icon.tsx`(텍스트 `textFields`, 오버레이 `layers`, 필터 `filter`(Material "filter_vintage" 등), 수정 `tune`, 비율 `cropFree`, `rotate90DegreesCcw`, `straighten`, `brightness`, `contrast`, `autoFixHigh`, `invertColors`(채도), `thermostat`(따뜻함), `delete` 있음)

**Interfaces:** `EditorStep({ items: PickedMedia[]; edits; onEditsChange; postId; onBack; onAddMore; onDone(picked) })`

- [ ] **Step 1: 테스트**(캔버스·Skia 목) 도구 5개(`editor.tools.*`)가 보인다. 썸네일을 누르면 지금 사진이 바뀐다(선택 상태). 영상이면 도구 5개 모두 꺼짐. `+` → `onAddMore`. 편집한 사진 썸네일에는 작은 점. X: 편집 없으면 바로 `onBack`, 있으면 `editor.discardTitle` 확인 창. 다음 → `finishEditing` 결과로 `onDone`, 그동안 다음 자리에 로딩.
- [ ] **Step 2~4**(레이아웃: 위 둥근 X 44, 캔버스는 시트가 없을 때 남은 높이, 도구 칸 녹화 기준 둥근 사각 6칸 → 5칸 너비 나눔, 아래 썸네일 48 + `+` 48, 다음 알약 `colors.primary`) → [ ] **Step 5: 커밋** `편집 화면 뼈대(캔버스, 도구 줄, 썸네일, 다음)`

### Task 7: 시트 틀과 비율·수정·필터

**Files:**

- Create: `editor/editor-sheet.tsx`(아래 "취소 | 제목 | 완료" 줄, 열린 동안 캔버스 높이 줄임), `editor/value-slider.tsx`(+test, RNGH Pan, -100~100, 접근성 adjustable 증감 10), `editor/ratio-sheet.tsx`, `editor/adjust-sheet.tsx`, `editor/filter-sheet.tsx`(+ 각 test)

- [ ] **Step 1: 테스트** 비율 4개를 누르면 `ratio`가 바뀌고 `crop`이 새 틀의 최소 배율로. 수정: 도구를 누르면 슬라이더, 접근성 증가로 값 +10, 취소하면 시트를 연 때 값으로, 완료하면 남음. 조정: 90° 버튼 → `rotate90` 1. 필터: 8개 이름(`editor.filters.*`), 누르면 `filter` 바뀜, 취소 되돌림.
- [ ] **Step 2~4**(필터 썸네일은 작게 줄인 Skia 이미지에 `buildColorMatrix(adjust, f)`) → [ ] **Step 5: 커밋** `비율·수정·필터 시트를 둠`

### Task 8: 텍스트 레이어

**Files:** Create `editor/text-input-overlay.tsx`(+test), `editor/layer-handle.tsx`(투명 RN 뷰로 레이어 위치에 겹쳐 끌기·두 손가락 크기·회전, 아래 휴지통에 놓으면 삭제), 문구

- [ ] **Step 1: 테스트** 텍스트 도구 → 입력창, 색 6개(`editor.text.colors.*`), 완료 → 레이어 하나(가운데 0.5, 0.5). 빈 글자로 완료하면 레이어 없음. 레이어를 누르면 같은 글로 다시 열림. 접근성 동작 "지우기"로 삭제.
- [ ] **Step 2~4** → [ ] **Step 5: 커밋** `사진에 글자를 올리는 텍스트 도구를 둠`

### Task 9: 운동 기록 스티커

**Files:** Create `editor/sticker-sheet.tsx`(+test), `editor/workout-sticker.tsx`(Skia: 카드·경로·큰 거리, 흰 글자와 그림자, 경로는 위경도를 상자에 맞춰 `Path`)

- [ ] **Step 1: 테스트** 기록이 있으면 스티커 3개(경로 없으면 2개), 누르면 레이어 추가. `usePostWorkout` 실패면 오버레이 도구 꺼짐.
- [ ] **Step 2~4** → [ ] **Step 5: 커밋** `운동 기록 스티커 오버레이를 둠`

### Task 10: 마무리 검증

- [ ] 개발 빌드 다시 하기: `LANG=en_US.UTF-8 npx expo prebuild -p ios --no-install && (cd ios && pod install) && npx expo run:ios --device tooplay-frontend-security-review-286772 --no-bundler`, 앱은 `xcrun simctl launch --terminate-running-process DF960594-DEC9-4CE8-B861-CAC6C0B4C6B3 com.tooplay.front --initialUrl http://localhost:8082`
- [ ] 시뮬레이터: 고르기 → 편집 → 각 도구 → 다음 → 미디어 줄. 녹화 프레임과 나란히 비교. 결과 파일을 열어 미리보기와 같은지(필터, 자르기, 글자 위치). 라이트·다크.
- [ ] 네 가지 검사 통과, 커밋.
