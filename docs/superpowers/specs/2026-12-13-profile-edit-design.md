# 프로필 편집 설계

## 왜

내 프로필의 "프로필 편집" 버튼은 지금 "준비 중" 토스트만 띄운다. 편집 화면에서 바꿀 수 있는 항목은 가입 때의 프로필 등록 화면과 같다. 그래서 그 입력 화면을 편집에서도 함께 써서 두 화면의 생김새와 검사 규칙을 하나로 맞춘다.

## 목표

- 프로필 탭의 "프로필 편집"을 누르면 편집 화면이 열린다. 지금 값이 채워져 있다.
- 사진, 닉네임, 상태 메시지, 성별, 국가, 공개 범위 2개, GPS 숨김 2개를 바꾸고 저장한다.
- 가입 화면과 편집 화면이 같은 입력 컴포넌트를 쓴다. 두 화면은 제목, 버튼 문구, 저장 방식만 다르다.
- 바꾼 것이 있는데 저장하지 않고 나가려 하면 확인 창을 띄운다.

## 하지 않는 것

- 이메일 바꾸기. 필요 없다(사용자 결정). 이메일은 가입 화면처럼 읽기 전용으로 보인다.
- 새 시안. 편집 화면은 가입 화면(`docs/design/profile-setup-mockup.png`)과 같은 모양이다.

## 백엔드 API(테스트 서버 `/v3/api-docs`, 2026-12-13 확인)

| 하는 일     | API                                                        | 내용                                                                                                                                                             |
| ----------- | ---------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 지금 값     | `GET /api/v1/users/me/profile/edit`                        | `nickName`, `statusMsg`, `profileImage`, `email`, `isOAuthAccount`, `gender`, `country`, `profileScope`, `activityScope`, `gpsHideRangeStart`, `gpsHideRangeEnd` |
| 저장        | `PATCH /api/v1/users/me/profile`                           | 위 항목 중 바뀐 것만 보낸다(`email`도 받지만 보내지 않는다). 사진은 `profileImage`에 업로드로 받은 `tmpUrl`. 응답은 저장된 전체 값(지금 값과 같은 모양)          |
| 사진 올리기 | `POST /api/v1/users/me/profile-image/presigned-upload-url` | `{ fileName, contentType, contentLength }` → `{ presignedUrl, tmpUrl }`. 가입 때와 같이 `presignedUrl`에 PUT한다                                                 |

## 성별: `OTHER`는 "선택 안 함"

백엔드 성별은 `MAN`, `WOMAN`, `OTHER`이고, `OTHER`는 "선택 안 함"이다(사용자 확인, 이미 `OTHER`인 회원이 있다). 지금 가입 화면은 "선택 안 함"일 때 `null`을 보낸다.

- 폼의 성별 값을 `'MAN' | 'WOMAN' | 'OTHER'`로 바꾸고 기본값을 `'OTHER'`로 둔다. 화면의 세 칸(남성, 여성, 선택 안 함)은 그대로다.
- 가입 완료도 "선택 안 함"이면 `OTHER`를 보낸다(`null`을 보내지 않는다).
- 편집 저장에서 `null`은 "안 바꿈"으로 읽힐 수 있다. `OTHER`를 보내면 "선택 안 함"으로 되돌릴 수 있다.

## 만드는 방법

다음 세 가지를 견주었다.

- **A. 같은 기능 폴더 안에서 폼을 나눠 쓰기 (고름)**: `features/profile-setup` 안에서 입력 부분을 `ProfileForm`으로 빼고, 가입 화면과 새 편집 화면이 함께 쓴다. 기능끼리 import하지 않는 규칙을 지키고 바꾸는 범위가 가장 작다.
- B. 폼을 `shared/`로 올리기: 프로필 전용 검사 규칙, 선택지, 문구가 공용 계층에 올라가 ADR-0001의 구조와 맞지 않는다.
- C. 화면 하나에 `mode`를 두기: 가입 흐름(토큰 저장)과 편집 흐름(바뀐 것만 저장)이 분기로 섞여 테스트와 수정이 어려워진다.

공통인 것은 생김새(폼)이고 다른 것은 저장 흐름이다. 그래서 폼만 함께 쓰고 저장은 화면마다 둔다.

### 파일

- `features/profile-setup/components/profile-form.tsx`: 사진부터 GPS 카드까지. `control`(react-hook-form), 사진 고르기, 선택 시트를 여는 함수, 이메일 칸(값, 인증 표시 여부)을 받는다. 제출 버튼은 화면이 둔다.
- `features/profile-setup/profile-setup-screen.tsx`: `ProfileForm`을 쓰도록 줄인다. 하는 일은 그대로다.
- `features/profile-setup/profile-edit-screen.tsx`(새): 지금 값을 읽어 폼을 채우고, 바뀐 항목만 저장한다.
- `features/profile-setup/api.ts`, `queries.ts`, `types.ts`: 편집 API 세 개와 훅(`useProfileEditInfo`, `useUpdateProfile`)
- `app/profile-edit/index.tsx`, `app/profile-edit/[option].tsx`(새): 로그인 뒤 화면 묶음(`Stack.Protected guard={signedIn}`)에 둔다. 선택 시트는 가입 쪽과 같은 `formSheet` 설정이다.
- `OptionSheetScreen`은 고른 값을 돌려줄 경로(`returnTo`: `/profile-setup` 또는 `/profile-edit`)를 받는다.
- `features/profile/profile-screen.tsx`: "프로필 편집"이 `/profile-edit`를 연다.

### 편집 화면이 하는 일

- 열면 `GET .../profile/edit`를 부른다. 불러오는 중은 `LoadingView`, 실패는 `ErrorView`(다시 시도)다.
- 받은 값으로 폼을 채운다. 사진은 받은 `profileImage` 주소를 보이고, 새로 고르면 그 사진으로 바뀐다.
- 머리 제목은 "프로필 편집", 버튼은 "저장"이다. 바뀐 항목이 없거나 저장 중이면 버튼을 누를 수 없다.
- 저장하면 새로 고른 사진이 있을 때만 먼저 올리고, 바뀐 항목만 `PATCH`로 보낸다. 상태 메시지 지우기와 사진 내리기는 아래 "백엔드에서 값을 비울 수 없다"를 본다.
- 성공하면 편집 쿼리에 응답을 넣고, 내 정보(`meKeys.me()`)를 다시 불러오고, 토스트("저장했어요")를 띄우고 뒤로 간다.
- 실패하면 가입 화면처럼 해당 칸 아래와 토스트로 알린다. 가입 세션 에러(`A001` 등)는 편집에 없으니, 에러 해석은 가입과 편집이 공통 부분을 나눠 쓴다.

### 저장하지 않고 나갈 때

- 폼에 바뀐 항목이 있으면 화면을 떠나는 모든 길(뒤로 버튼, iOS 옆으로 밀기, Android 뒤로 가기)을 막고 확인 창을 띄운다. expo-router의 `usePreventRemove`를 쓴다(iOS 옆으로 밀기도 함께 막힌다).
- 확인 창은 다른 화면처럼 `Alert.alert`다. 제목 "변경사항을 저장하지 않고 나갈까요?", 버튼 "계속 편집"(취소)과 "나가기"(destructive). "나가기"를 누르면 막았던 이동을 그대로 이어서 한다.
- 저장에 성공해 뒤로 갈 때와 바뀐 항목이 없을 때는 묻지 않는다.

### 사진 내리기

- 사진을 누르면 선택지를 띄운다: "앨범에서 선택", "기본 사진으로 변경"(사진이 있을 때만), 취소(사용자 결정, 인스타그램과 같은 방식).
- "기본 사진으로 변경"은 폼의 사진을 비운다. 저장할 때 백엔드에 사진 지우기를 보낸다.

### 백엔드에서 값을 비울 수 없다(2026-12-13 백엔드 코드 확인)

`/Users/apple/Downloads/backend`의 `MemberUseCaseService.updateMemberProfile`과 `Member.updateProfile`을 읽었다.

- 문자열 항목은 앞뒤 공백을 뺀 뒤 비어 있으면 `null`로 바꾸고(`normalizeNullable`), `null`인 항목은 바꾸지 않는다.
- 그래서 `profileImage`에 `null`이나 `""`를 보내도 사진이 그대로다. **사진을 내릴 방법이 없다.**
- `statusMsg`도 같다. `""`를 보내도 그대로라 **상태 메시지를 지울 방법이 없다.**
- 성별은 `OTHER`를 보내면 "선택 안 함"으로 바뀐다(문제 없음).

사진 내리기와 상태 메시지 지우기는 백엔드를 바꾼 뒤에 된다.

### 값을 비우는 약속(사용자 결정, 백엔드에 요청)

- **사진**: 새 API `DELETE /api/v1/users/me/profile-image`로 지운다. 지우면 프로필 사진이 없어진다(`profileImage: null`).
- **상태 메시지**: `PATCH`의 `statusMsg`가 `""`(공백만 있는 것 포함)이면 비운다. 보내지 않거나 `null`이면 그대로 둔다.
- 저장 순서: 사진을 내렸으면 먼저 `DELETE`를 부르고, 그다음 바뀐 항목이 남아 있으면 `PATCH`를 부른다. 내린 뒤 새 사진을 골랐으면 `DELETE` 없이 새 사진만 올린다.
- 앱은 이 약속대로 만든다. 백엔드가 테스트 서버에 올라가기 전에는 사진 내리기가 404로, 상태 메시지 지우기는 그대로 두는 것으로 끝난다. 앱 PR은 백엔드가 올라간 뒤 테스트 서버에서 두 가지를 확인하고 머지한다.

### 문구

- 제목 "프로필 편집", 버튼 "저장", 저장 토스트, 저장 실패 문구, 나가기 확인 창 문구를 `profileSetup` 문구 파일(ko, ja)에 더한다. 입력 칸 문구는 가입 것을 그대로 쓴다.

## 짓는 사람에게 맡기는 것

- `ProfileForm`이 받는 props의 정확한 모양
- 바뀐 항목을 고르는 방법(react-hook-form의 `dirtyFields`를 쓰거나 처음 값과 견준다)
- 기능 폴더 이름은 `profile-setup` 그대로 둔다. 바꾸면 import가 많이 바뀌고 얻는 것이 적다.
