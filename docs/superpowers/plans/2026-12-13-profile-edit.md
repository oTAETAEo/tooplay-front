# 프로필 편집 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 프로필 탭의 "프로필 편집"으로 여는 편집 화면을 만든다. 가입 때의 프로필 등록 화면과 같은 입력 폼을 함께 쓴다.

**Architecture:** `features/profile-setup` 안에서 입력 부분을 `ProfileForm`으로 빼고, 가입 화면(`ProfileSetupScreen`)과 새 편집 화면(`ProfileEditScreen`)이 함께 쓴다. 편집 저장은 처음 값과 지금 값을 견주는 순수 함수(`edit-form.ts`)로 바뀐 항목만 골라 `PATCH`하고, 사진 내리기는 새 `DELETE` API를 부른다. 선택 시트는 값을 돌려줄 경로를 인자로 받아 로그인 전(`/profile-setup/[option]`)과 후(`/profile-edit/[option]`)에 같은 화면을 띄운다.

**Tech Stack:** Expo SDK 58, expo-router 58(`usePreventRemove`), TanStack Query, react-hook-form + zod, i18next, Jest + React Native Testing Library v14

**Spec:** `docs/superpowers/specs/2026-12-13-profile-edit-design.md`

## Global Constraints

- CLAUDE.md의 규칙을 모두 따른다. 특히: 의존은 `app → features → shared`, 기능끼리 import 금지, 화면에서 `fetch` 금지(화면 → 훅 → `api.ts` → `shared/api/client`), 쿼리 키는 `queries.ts` 안에서만.
- 화면 문구는 모두 `t(...)`. 새 문구는 `src/shared/i18n/locales/{ko,ja}/profileSetup.json`에 함께 넣는다. 일본어는 개발자 초안이라 PR 본문에 검토 필요를 적는다.
- 색은 `useTheme()`의 `colors`만, 글자는 `typography`, 아이콘은 `shared/ui`의 `Icon`.
- 확인 창은 `Alert.alert`(다른 화면과 같다).
- API(테스트 서버 `/v3/api-docs`):
  - `GET /api/v1/users/me/profile/edit` → `ProfileEditInfo`
  - `PATCH /api/v1/users/me/profile` (바뀐 항목만) → `ProfileEditInfo`
  - `POST /api/v1/users/me/profile-image/presigned-upload-url` `{ fileName, contentType, contentLength }` → `{ presignedUrl, tmpUrl }`
  - `DELETE /api/v1/users/me/profile-image` → `ProfileEditInfo`로 가정(백엔드 세션 `profile-image-delete-api`가 만드는 중. 응답 모양이 다르면 Task 2의 `deleteMyProfileImage`만 고친다)
- 성별은 `MAN | WOMAN | OTHER`, `OTHER`가 "선택 안 함". `null`을 보내지 않는다.
- 상태 메시지 비우기는 `PATCH`의 `statusMsg: ""`.
- 끝내기 전에 `npm run typecheck`, `npm run lint`, `npm run format:check`, `npm test`.

## Review Focus

1. **처음 값이 앱이 모르는 값**: 편집 정보의 `country`가 `KR`/`JP`가 아니거나, `gender`·공개 범위·GPS가 `null`(예전 회원). 폼은 기본값(`KR`, `OTHER`, `PUBLIC`, `NONE`)으로 보이고, 사용자가 그 칸을 바꾸지 않으면 저장 요청에 그 항목이 들어가지 않아야 한다. Task 2의 `toEditFormValues`와 `buildProfilePatch` 테스트가 고정한다.
2. **닉네임 앞뒤 공백만 바꿈**: `"토플 "`처럼 공백만 더하면 바뀐 것이 아니다(저장 버튼이 꺼져 있고 나가기 확인 창도 없다). Task 2 `hasProfileChanges` 테스트.
3. **사진을 내렸다가 새 사진을 고름 / 새 사진을 골랐다가 내림**: 앞의 경우는 업로드만, 뒤의 경우는 `DELETE`만(원래 사진이 있을 때). 원래 사진이 없는데 내리기는 메뉴에 없다. Task 2 `saveProfileEdit`, Task 4 화면 테스트.
4. **저장 성공 뒤 뒤로 가기에 확인 창이 뜨지 않음**: 저장하고 나가는 길이 `usePreventRemove`에 막히면 안 된다. Task 4 테스트.
5. **저장 중 두 번 누르기**: 저장 중에는 버튼이 꺼진다. Task 4 테스트.

---

### Task 1: 성별 "선택 안 함"을 `OTHER`로

**Files:**

- Modify: `src/features/profile-setup/types.ts`(`GENDERS`, `CompleteSignupRequest.gender`)
- Modify: `src/features/profile-setup/schemas.ts`(`gender`, `DEFAULT_PROFILE_FORM.gender`)
- Modify: `src/features/profile-setup/components/gender-selector.tsx`
- Modify: `src/shared/i18n/locales/{ko,ja}/profileSetup.json`(`genderOption.none` → `genderOption.OTHER`, 값은 그대로)
- Test: `schemas.test.ts`, `profile-setup-screen.test.tsx`, `api.test.ts`

**Interfaces:**

- Produces: `GENDERS = ['MAN', 'WOMAN', 'OTHER'] as const`, `Gender = 'MAN' | 'WOMAN' | 'OTHER'`. 폼의 `gender`는 `Gender`(nullable 아님), 기본값 `'OTHER'`. `GenderSelector`의 `value: Gender`, `onChange: (value: Gender) => void`.

- [ ] **Step 1: 브랜치 준비.** 최신 `main` 위로 옮기고 이름을 규칙에 맞춘다.

```bash
git fetch && git rebase origin/main && git branch -m feat/profile-edit
```

- [ ] **Step 2: 실패하는 테스트로 바꾸기**
  - `profile-setup-screen.test.tsx`: 기존 `gender: null` 기대를 `gender: 'OTHER'`로(154, 191행). 새 테스트 `'성별을 고르지 않으면 선택안함(OTHER)이 골라져 있다'`: `screen.getByRole('radio', { name: '선택안함' })`가 `toBeSelected()`.
  - `schemas.test.ts`: 입력의 `gender: null` → `'OTHER'`. 새 테스트 `'성별 null은 통과하지 않는다'`: `profileFormSchema.safeParse({ ...valid, gender: null }).success === false`.
- [ ] **Step 3:** `npx jest src/features/profile-setup` → 위 테스트 FAIL.
- [ ] **Step 4: 구현.** `GenderSelector`는 `GENDERS` 세 값을 `t('profileSetup.genderOption.<값>')`으로 그린다(따로 붙이던 `null` 칸을 뺀다). 주석의 "선택안함은 null"을 "OTHER"로 고친다.
- [ ] **Step 5:** `npx jest src/features/profile-setup` PASS, `npm run typecheck` 통과.
- [ ] **Step 6: Commit**(설계 문서와 이 계획도 함께)

```bash
git add docs/superpowers/specs/2026-12-13-profile-edit-design.md docs/superpowers/plans/2026-12-13-profile-edit.md src/features/profile-setup src/shared/i18n/locales
git commit -m "가입 프로필의 성별 선택안함을 백엔드 OTHER로 보냄"
```

---

### Task 2: 편집 API, 저장 함수, 쿼리

**Files:**

- Modify: `src/features/profile-setup/types.ts`
- Create: `src/features/profile-setup/edit-form.ts`, `edit-form.test.ts`
- Modify: `src/features/profile-setup/api.ts`, `api.test.ts`
- Modify: `src/features/profile-setup/queries.ts`, Create `queries.test.tsx`
- Modify: `src/features/profile-setup/submit-error.ts`, `submit-error.test.ts`

**Interfaces:**

- Consumes: Task 1의 `Gender`. 기존 `PickedPhoto`, `profileFormSchema`, `ProfilePhotoUploadError`, `uploadFileToUrl`.
- Produces:
  - `types.ts`: `ProfileEditInfo = { nickName: string; statusMsg: string | null; profileImage: string | null; email: string | null; isOAuthAccount: boolean; gender: Gender | null; country: string | null; profileScope: Scope | null; activityScope: Scope | null; gpsHideRangeStart: GpsHideScope | null; gpsHideRangeEnd: GpsHideScope | null }`, `UpdateProfileRequest = Partial<{ nickName: string; statusMsg: string; profileImage: string; gender: Gender; country: Country; profileScope: Scope; activityScope: Scope; gpsHideRangeStart: GpsHideScope; gpsHideRangeEnd: GpsHideScope }>`
  - `edit-form.ts`: `profileEditFormSchema = profileFormSchema.extend({ removePhoto: z.boolean() })`, `ProfileEditFormInput`, `ProfileEditFormValues`(z.input/z.output), `toEditFormValues(info: ProfileEditInfo): ProfileEditFormInput`(`photo: null`, `removePhoto: false`, 모르는 값·`null`은 `DEFAULT_PROFILE_FORM` 값, `statusMsg: null` → `''`), `buildProfilePatch(initial: ProfileEditFormInput, current: ProfileEditFormInput): UpdateProfileRequest`(닉네임은 trim해서 견주고 trim한 값을 보낸다. 사진 항목은 넣지 않는다), `hasProfileChanges(initial, current): boolean`(패치가 비어 있지 않거나 `current.photo !== null`이거나 `current.removePhoto`)
  - `api.ts`: `getProfileEditInfo(): Promise<ProfileEditInfo>`, `updateMyProfile(body: UpdateProfileRequest): Promise<ProfileEditInfo>`, `deleteMyProfileImage(): Promise<ProfileEditInfo>`, `requestMyProfileImageUpload(photo: PickedPhoto): Promise<{ presignedUrl: string; tmpUrl: string }>`, `saveProfileEdit(initial: ProfileEditFormInput, form: ProfileEditFormValues, hadImage: boolean): Promise<ProfileEditInfo | null>`(보낼 것이 없으면 `null`)
  - `queries.ts`: `profileEditKeys = { info: () => ['profile-edit'] as const }`, `useProfileEditInfo()`, `useSaveProfileEdit()`(성공하면 결과가 있을 때 `profileEditKeys.info()`에 넣고 `meKeys.me()`를 invalidate)
  - `submit-error.ts`: `resolveSubmitError(error, { hadPhoto, inSignup }: { hadPhoto: boolean; inSignup: boolean })`. `inSignup`이 false면 `SIGNUP_SESSION_CODES` 분기를 건너뛴다.

- [ ] **Step 1: 실패하는 테스트 쓰기**
  - `edit-form.test.ts`
    - `'모르는 국가와 null 값은 기본값으로 채운다'`: `toEditFormValues({ ...info, country: 'US', gender: null, profileScope: null, gpsHideRangeEnd: null, statusMsg: null })` → `country: 'KR'`, `gender: 'OTHER'`, `profileScope: 'PUBLIC'`, `gpsHideRangeEnd: 'NONE'`, `statusMsg: ''`, `photo: null`, `removePhoto: false`.
    - `'바뀐 항목만 담는다'`: `initial`에서 `profileScope`만 `'FRIEND'`로 바꾼 `current` → `{ profileScope: 'FRIEND' }`.
    - `'기본값으로 채운 칸은 그대로면 보내지 않는다'`: `country: 'US'`로 만든 `initial`과 같은 `current` → `{}`.
    - `'닉네임은 trim해서 견주고 보낸다'`: `initial.nickName = '토플'`, `current.nickName = ' 토플 '` → `{}`; `' 새이름 '` → `{ nickName: '새이름' }`.
    - `'상태 메시지를 지우면 빈 문자열을 보낸다'`: `'안녕'` → `''` → `{ statusMsg: '' }`.
    - `'hasProfileChanges'`: 같으면 `false`, `photo`가 있으면 `true`, `removePhoto: true`면 `true`, 닉네임 공백만 다르면 `false`.
  - `api.test.ts`(`api` 목, `uploadFileToUrl` 목)
    - 경로: `getProfileEditInfo` → `api.get('/api/v1/users/me/profile/edit')`; `updateMyProfile(b)` → `api.patch('/api/v1/users/me/profile', b)`; `deleteMyProfileImage` → `api.delete('/api/v1/users/me/profile-image')`; `requestMyProfileImageUpload(photo)` → `api.post('/api/v1/users/me/profile-image/presigned-upload-url', { fileName, contentType, contentLength })`.
    - `'새 사진은 올린 뒤 tmpUrl을 profileImage로 보낸다'`: `form.photo` 있음 → upload 순서대로 호출되고 `api.patch`의 body에 `profileImage: 'tmp-url'`, `api.delete` 호출 없음.
    - `'사진을 내리면 DELETE만 부른다'`: `removePhoto: true`, `photo: null`, `hadImage: true`, 다른 변경 없음 → `api.delete` 1번, `api.patch` 없음, 결과는 delete 응답.
    - `'사진을 내리고 닉네임도 바꾸면 DELETE 다음 PATCH'`: 호출 순서 delete → patch, 결과는 patch 응답.
    - `'내렸다가 새 사진을 고르면 DELETE 없이 올린다'`: `removePhoto: true`, `photo` 있음 → `api.delete` 없음.
    - `'원래 사진이 없으면 내려도 DELETE를 부르지 않는다'`: `hadImage: false`, `removePhoto: true` → 아무 요청 없음, 결과 `null`.
    - `'사진 단계에서 실패하면 ProfilePhotoUploadError'`: upload 거절 → `rejects.toBeInstanceOf(ProfilePhotoUploadError)`.
  - `submit-error.test.ts`: `'편집에서는 A004를 가입 만료로 보지 않는다'`: `resolveSubmitError(new ApiError(401, 'A004', 'x'), { hadPhoto: false, inSignup: false }).toast !== t('profileSetup.errors.signupExpired')`. 기존 호출에는 `inSignup: true`를 더한다.
  - `queries.test.tsx`(`retry: false`, `gcTime: Infinity`, `afterEach`에서 `clear()`): `'저장하면 편집 정보에 응답을 넣고 내 정보를 다시 부른다'`: `saveProfileEdit` 목이 `info2`를 돌려주면 `client.getQueryData(profileEditKeys.info())`가 `info2`이고, `invalidateQueries`가 `{ queryKey: ['me'] }`로 불린다.
- [ ] **Step 2:** `npx jest src/features/profile-setup` → 새 테스트 FAIL.
- [ ] **Step 3: 구현.** 위 Interfaces대로. `saveProfileEdit` 순서: (1) `form.photo`가 있으면 업로드해서 `profileImage = tmpUrl`(실패하면 `ProfilePhotoUploadError`로 감싼다), (2) 아니고 `form.removePhoto && hadImage`면 `deleteMyProfileImage()`, (3) 패치(`buildProfilePatch` + `profileImage`)가 비어 있지 않으면 `updateMyProfile`. 마지막으로 받은 응답을 돌려준다.
- [ ] **Step 4:** `npx jest src/features/profile-setup` PASS, `npm run typecheck`.
- [ ] **Step 5: Commit** `"프로필 편집 API와 바뀐 항목만 고르는 저장 함수"`

---

### Task 3: 가입 화면에서 `ProfileForm` 빼기, 선택 시트가 돌아갈 곳 받기

화면 동작은 바꾸지 않는 정리다. 기존 `profile-setup-screen.test.tsx`가 그대로 통과해야 한다.

**Files:**

- Create: `src/features/profile-setup/components/profile-form.tsx`
- Create: `src/features/profile-setup/components/profile-form-header.tsx`
- Modify: `src/features/profile-setup/profile-setup-screen.tsx`
- Modify: `src/features/profile-setup/option-sheet-screen.tsx`, `option-sheet-screen.test.tsx`
- Modify: `src/app/profile-setup/[option].tsx`

**Interfaces:**

- Consumes: Task 1의 폼 타입.
- Produces:
  - `ProfileFormHeader({ title }: { title: string })`: 지금 가입 화면의 머리(안전 영역, 뒤로 버튼 `router.back()`, 가운데 제목, 아래 선). 수치 상수와 주석을 그대로 옮긴다.
  - `ProfileForm<T extends ProfileFormInput>` props: `control: Control<T>`, `photoUri: string | null`, `photoError?: string`, `onPhotoPress: () => void`, `email: { address: string; verified: boolean } | null`, `onOpenOption: (field: OptionField) => void`, `footer: ReactNode`. 사진부터 GPS 카드와 `footer`(버튼 자리)까지 스크롤 본문 전체를 그린다(`ScrollView`의 `keyboardShouldPersistTaps`, `automaticallyAdjustKeyboardInsets`, 아래 여백 포함). 이메일 칸의 "연동완료" 표시는 `verified`일 때만.
  - `OptionSheetScreen` props에 `returnTo: '/profile-setup' | '/profile-edit'` 추가. "선택완료"는 `router.dismissTo({ pathname: returnTo, params: { field, value } })`.
- [ ] **Step 1: 실패하는 테스트.** `option-sheet-screen.test.tsx`의 모든 `render`에 `returnTo="/profile-setup"`을 넘기고, 새 테스트 `'편집 화면에서 열면 /profile-edit로 돌아간다'`: `returnTo="/profile-edit"` → `mockDismissTo`가 `{ pathname: '/profile-edit', params: { field: 'profileScope', value: 'FRIEND' } }`.
- [ ] **Step 2:** `npx jest src/features/profile-setup/option-sheet-screen` FAIL.
- [ ] **Step 3: 구현.** `ProfileFormHeader`, `ProfileForm`을 만들고 `ProfileSetupScreen`이 둘을 쓰게 줄인다(가입 화면은 `email={credentials?.email ? { address: credentials.email, verified: true } : null}`, `footer`에 "가입완료" `PrimaryButton`). `app/profile-setup/[option].tsx`는 `returnTo="/profile-setup"`을 넘긴다.
- [ ] **Step 4:** `npx jest src/features/profile-setup` 전부 PASS(가입 화면 테스트 수정 없이), `npm run typecheck`, `npm run lint`.
- [ ] **Step 5: Commit** `"가입 프로필 입력 폼을 ProfileForm으로 빼고 선택 시트가 돌아갈 곳을 받음"`

---

### Task 4: 프로필 편집 화면

**Files:**

- Create: `src/features/profile-setup/profile-edit-screen.tsx`, `profile-edit-screen.test.tsx`
- Create: `src/app/profile-edit/index.tsx`, `src/app/profile-edit/[option].tsx`
- Modify: `src/app/_layout.tsx`
- Modify: `src/features/profile/profile-screen.tsx`, `profile-screen.test.tsx`
- Modify: `src/shared/i18n/locales/{ko,ja}/profileSetup.json`

**Interfaces:**

- Consumes: Task 2의 `useProfileEditInfo`, `useSaveProfileEdit`, `toEditFormValues`, `profileEditFormSchema`, `hasProfileChanges`, `resolveSubmitError(..., { inSignup: false })`; Task 3의 `ProfileForm`, `ProfileFormHeader`, `OptionSheetScreen`의 `returnTo`; 기존 `useProfilePhotoPicker`.
- Produces: `ProfileEditScreen()`(props 없음). 라우트 `/profile-edit`, `/profile-edit/[option]`.

문구(ko / ja 초안). 키는 `profileSetup.edit.*`, `profileSetup.photo.*`:

| 키                        | ko                                 | ja                           |
| ------------------------- | ---------------------------------- | ---------------------------- |
| `edit.title`              | 프로필 편집                        | プロフィール編集             |
| `edit.save`               | 저장                               | 保存                         |
| `edit.saved`              | 프로필을 저장했어요                | プロフィールを保存しました   |
| `edit.leaveTitle`         | 변경사항을 저장하지 않고 나갈까요? | 変更を保存せずに戻りますか？ |
| `edit.keepEditing`        | 계속 편집                          | 編集を続ける                 |
| `edit.leave`              | 나가기                             | 戻る                         |
| `photo.menuTitle`         | 프로필 사진                        | プロフィール写真             |
| `photo.chooseFromLibrary` | 앨범에서 선택                      | アルバムから選択             |
| `photo.removePhoto`       | 기본 사진으로 변경                 | デフォルト画像に変更         |

- [ ] **Step 1: 실패하는 테스트**(`profile-edit-screen.test.tsx`. `./api` 목, `expo-router` 목에 `useRouter: () => ({ push, back })`, `useLocalSearchParams`, `useNavigation: () => ({ dispatch })`, `usePreventRemove: jest.fn()`; `Alert.alert` spy; 가입 화면 테스트의 `Providers` 방식)
  - `'불러오는 동안 LoadingView, 실패하면 ErrorView'`
  - `'받은 값으로 폼을 채운다'`: 닉네임 입력칸 값 `'토플'`, `'친구만'` 알약이 보이고, `'선택안함'` 라디오가 골라져 있다(`gender: 'OTHER'`), 이메일 `'a@b.com'`이 보인다.
  - `'바뀐 것이 없으면 저장 버튼이 꺼져 있다'`: `getByRole('button', { name: '저장' })`가 `toBeDisabled()`.
  - `'닉네임을 바꾸고 저장하면 바뀐 항목만 보내고 뒤로 간다'`: `saveProfileEdit` 호출의 두 번째 인자에 `nickName: '새이름'`, 토스트 `'프로필을 저장했어요'`, `mockBack` 1번.
  - `'저장 중에는 버튼이 꺼진다'`: `saveProfileEdit`를 풀리지 않는 Promise로 두고 누르면 `toBeDisabled()`.
  - `'사진이 있으면 메뉴에 기본 사진으로 변경이 있고, 고르면 사진이 사라진다'`: 사진 버튼을 누르면 `Alert.alert`가 `'프로필 사진'`과 버튼 `['앨범에서 선택', '기본 사진으로 변경', '취소']`로 불리고, "기본 사진으로 변경" `onPress`를 부르면 `queryByTestId('profile-photo')`가 없다.
  - `'사진이 없으면 메뉴 없이 바로 앨범을 연다'`: `profileImage: null` → 누르면 `Alert.alert` 없이 `launchImageLibraryAsync` 호출.
  - `'바꾼 것이 있으면 나가기를 막고 확인 창을 띄운다'`: 닉네임을 바꾸면 `usePreventRemove` 마지막 호출의 첫 인자가 `true`. 그 콜백을 `{ data: { action } }`로 부르면 `Alert.alert('변경사항을 저장하지 않고 나갈까요?', …)`, "나가기" `onPress` → `dispatch(action)`.
  - `'저장에 성공하면 나가기를 막지 않는다'`: 저장 성공 뒤 `usePreventRemove` 마지막 호출의 첫 인자가 `false`이고 `mockBack`이 불린다.
  - `'선택 시트에서 돌아온 값을 폼에 넣는다'`: `mockParams = { field: 'country', value: 'JP' }` → `'일본'`이 보이고 저장 버튼이 켜진다.
  - `profile-screen.test.tsx`: `'프로필 편집을 누르면 편집 화면을 연다'` → `router.push('/profile-edit')`.
- [ ] **Step 2:** `npx jest src/features/profile-setup/profile-edit-screen src/features/profile` FAIL.
- [ ] **Step 3: 구현**
  - `ProfileEditScreen`: `useProfileEditInfo()`가 로딩이면 `LoadingView`, 에러면 `ErrorView`(다시 시도 `refetch`), 데이터가 오면 안쪽 컴포넌트에 `initial = toEditFormValues(data)`를 넘겨 `useForm({ defaultValues: initial, resolver: zodResolver(profileEditFormSchema) })`.
  - 사진 표시: `photo?.uri ?? (removePhoto ? null : data.profileImage)`. 사진 버튼: 보이는 사진이 있으면 `Alert.alert(t('profileSetup.photo.menuTitle'), undefined, [앨범에서 선택 → pickPhoto, 기본 사진으로 변경(destructive) → setValue('photo', null) + setValue('removePhoto', true), 취소(cancel)])`, 없으면 바로 `pickPhoto`. 새 사진을 고르면 `photo`를 넣는다(`removePhoto`는 그대로 둔다. Task 2의 저장 함수가 사진 우선).
  - 이메일: `data.email`이 있으면 `{ address, verified: data.isOAuthAccount }`.
  - 저장: `hasProfileChanges(initial, values)`가 false거나 저장 중이면 버튼 끔. 성공하면 토스트 `edit.saved` → `setSaved(true)` → `saved`가 true가 된 뒤 `useEffect`에서 `router.back()`. 실패하면 가입 화면처럼 `resolveSubmitError(error, { hadPhoto: form.photo !== null, inSignup: false })`로 칸 에러와 토스트.
  - 나가기 막기: `usePreventRemove(changed && !saved, ({ data }) => Alert.alert(t('profileSetup.edit.leaveTitle'), undefined, [{ text: keepEditing, style: 'cancel' }, { text: leave, style: 'destructive', onPress: () => navigation.dispatch(data.action) }]))`.
  - 선택 시트 값: 가입 화면과 같은 `useLocalSearchParams` 효과. `openOption`은 `/profile-edit/[option]`으로 push.
  - `app/profile-edit/index.tsx`는 `<ProfileEditScreen />`, `[option].tsx`는 가입 것과 같고 `returnTo="/profile-edit"`.
  - `_layout.tsx`: `Stack.Protected guard={signedIn}` 안에 `profile-edit/index`(`animation: 'slide_from_right'`)와 `profile-edit/[option]`(가입 쪽과 같은 `formSheet` 옵션). 두 시트 옵션은 상수 하나로 함께 쓴다.
  - `profile-screen.tsx`: `onPress: () => router.push('/profile-edit')`. 쓰지 않게 된 `useToast`는 지운다(`common.comingSoon`은 기록 탭, 검색 탭이 아직 쓴다).
- [ ] **Step 4:** `npm run typecheck && npm run lint && npm run format:check && npm test` 모두 통과.
- [ ] **Step 5: 시뮬레이터 확인.** `npm run dev:sim`으로 띄워 프로필 탭 → 프로필 편집. 다음을 찍는다(`xcrun simctl io tooplay-<worktree 이름> screenshot …`): 편집 화면, 사진 메뉴, 나가기 확인 창, 공개 범위 시트. 가입 화면 시안(`docs/design/profile-setup-mockup.png`)과 견준다. 테스트 서버에서 닉네임·공개 범위 저장이 되는지 확인한다.
- [ ] **Step 6: Commit** `"프로필 편집 화면"`

---

### 머지 전 (백엔드가 올라간 뒤)

- [ ] 백엔드 세션(`profile-image-delete-api`)의 결과를 확인하고, `DELETE` 응답 모양이 가정과 다르면 `deleteMyProfileImage`와 그 테스트를 고친다.
- [ ] 테스트 서버에서 사진 내리기, 상태 메시지 지우기를 실제로 저장해 본다.
- [ ] CLAUDE.md 절차대로 PR(시뮬레이터 사진 포함, 일본어 검토 필요 표시).
