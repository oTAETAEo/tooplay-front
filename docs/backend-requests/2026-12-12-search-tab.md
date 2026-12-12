# 백엔드 요청: 검색 탭(공개 쇽 둘러보기, 쇽 검색 조회수, 최근 검색)

앱 검색 탭을 인스타그램 검색 탭처럼 바꾼다. 들어가면 공개 쇽을 3열 격자로 둘러보고, 검색창을 누르면 최근 검색이 보이고, 사람(닉네임)과 쇽(제목·태그)을 검색한다. 이미 있는 `GET /api/v1/users/search`, `GET /api/v1/post/shok/search`, `GET /api/v1/post/shok/{postId}`는 그대로 쓴다. 아래 세 가지를 추가해 주세요.

공통:

- 응답은 지금처럼 `{ result, code, message, data, timestamp }` 껍데기에 담는다.
- 커서는 앱이 해석하지 않고 받은 `nextCursor`를 그대로 `cursor`로 보낸다. 마지막 페이지면 `nextCursor: null`, `hasNext: false`.
- 시각은 UTC(Instant) 문자열.
- 로그인 필요(JWT). 차단했거나 나를 차단한 회원과 관련된 것은 모두 뺀다.

## 1. 공개 쇽 둘러보기 (새 API)

`GET /api/v1/post/shok/explore?cursor={string}&size={1~50, 기본 30}`

- 대상은 쇽 피드(`GET /api/v1/post/shok`)와 같다.
  - `activityScope = PUBLIC`
  - `shokVisibility = true`
  - 처리가 끝난(READY) 미디어가 1개 이상
  - 삭제·아카이브된 글 제외
  - 로그인 사용자가 차단했거나 로그인 사용자를 차단한 작성자의 글 제외
- 정렬: 최신순(postId 내림차순). 커서는 쇽 검색처럼 URL-safe Base64 문자열.
- 칸 하나가 글 하나이고, 대표 미디어 1개만 준다. 대표 미디어는 정렬 순서의 첫 미디어다. 영상이면 `previewUrl`은 포스터(정지 화면)다.
- `viewCount`는 `POST /api/v1/post/{postId}/view`로 올리는 그 조회수다.

응답 `data`:

```json
{
  "posts": [
    {
      "postId": 735,
      "previewMedia": {
        "mediaId": 10,
        "type": "VIDEO",
        "previewUrl": "https://cdn.example.com/.../poster.webp",
        "videoUrl": "https://cdn.example.com/.../video.m3u8"
      },
      "viewCount": 4050000
    }
  ],
  "nextCursor": "NzM1",
  "hasNext": true
}
```

- 모양은 `GET /api/v1/post/shok/search`의 `ShokSearchResponse`와 같고 칸에 `viewCount`만 더했다. 같은 응답 타입을 써도 좋다.
- 잘못된 `cursor`, `size`는 쇽 검색과 같은 검증 에러 코드를 쓴다.

## 2. 쇽 검색 응답에 조회수 추가 (기존 API 변경)

`GET /api/v1/post/shok/search`의 `posts[]` 칸에 `viewCount`(int64)를 추가한다. 1번과 같은 값이다. 검색 결과 격자도 둘러보기와 같은 칸으로 그린다.

## 3. 최근 검색 (새 API 4개)

회원마다 서버에 저장한다. 기기를 바꿔도 남고, 사람 줄의 팔로우 관계가 항상 지금 값으로 보이게 하려는 것이다.

### 3-1. 목록

`GET /api/v1/search/recent?cursor={string}&size={1~50, 기본 10}`

- 최근에 검색한 순(`searchedAt` 내림차순). 앱은 검색 탭에서 10개, "모두 보기" 화면에서 20개씩 이어 받는다.
- 탈퇴·가입 대기 회원, 차단 관계인 회원의 `USER` 줄은 빼고 준다(지우지는 않아도 된다).

응답 `data`:

```json
{
  "items": [
    {
      "recentId": 31,
      "type": "USER",
      "searchedAt": "2026-12-12T09:29:00Z",
      "user": {
        "userId": 7,
        "nickName": "ieere_1112",
        "profileImage": "https://cdn.example.com/.../profile.webp",
        "statusMsg": "최이레",
        "followStatus": "FOLLOWING"
      }
    },
    {
      "recentId": 30,
      "type": "KEYWORD",
      "searchedAt": "2026-12-12T09:20:00Z",
      "keyword": "한강 라이딩"
    }
  ],
  "nextCursor": "MzA",
  "hasNext": false
}
```

- `user`는 `GET /api/v1/users/search`의 `SearchUserResponse`와 같은 모양이다.
- `followStatus`(`NONE` | `FOLLOWING` | `FRIEND`)는 저장할 때 값이 아니라 **조회하는 지금**의 관계다.
- `type`이 `USER`면 `keyword`가 없고(null), `KEYWORD`면 `user`가 없다(null).

### 3-2. 남기기

`POST /api/v1/search/recent`

본문은 둘 중 하나다.

```json
{ "type": "USER", "userId": 7 }
```

```json
{ "type": "KEYWORD", "keyword": "한강 라이딩" }
```

- 앱이 부르는 때:
  - 검색 결과에서 사람을 눌렀을 때
  - 키보드 검색 버튼으로 쇽을 검색했을 때
  - 최근 검색 줄을 다시 눌렀을 때
- 같은 항목이 이미 있으면 새로 쌓지 않고 `searchedAt`만 지금으로 바꿔 맨 위로 올린다.
  - `USER`: 같은 `userId`
  - `KEYWORD`: 앞뒤 공백을 지운 같은 검색어(대소문자 구분 없이)
- 회원당 최대 50개다. 넘으면 오래된 것부터 지운다.
- 검증:
  - `KEYWORD`는 앞뒤 공백을 지워 저장한다. 공백과 `#`을 뺀 글자가 1자 이상이어야 한다(쇽 검색 `keyword` 규칙과 같다). 최대 길이는 100자를 제안한다.
  - `USER`는 존재하고 차단 관계가 아닌 회원이어야 한다. 나 자신도 남길 수 있다.
- 응답: 남긴 줄 하나(3-1의 `items[]` 한 칸과 같은 모양)를 준다. 앱은 지금 응답을 쓰지 않고 목록을 다시 받으니 본문이 없어도 된다.

### 3-3. 하나 지우기

`DELETE /api/v1/search/recent/{recentId}`

- 내 것이 아니거나 없으면 404(새 코드)로 응답한다. 이미 지운 것을 다시 지우는 경우는 성공으로 처리해도 된다.
- 본문 없이 성공.

### 3-4. 모두 지우기

`DELETE /api/v1/search/recent`

- 내 최근 검색을 모두 지운다. 본문 없이 성공.

## 바꾸지 않기를 바라는 것

- `GET /api/v1/post/shok/{postId}`는 지금처럼 조회수를 올리지 않는다. 앱은 이어 보기 화면에서 앞뒤 글을 미리 받는다. 사람이 실제로 보는 글에만 `POST /api/v1/post/{postId}/view`를 따로 부른다.

## 완료 확인

- 테스트 서버(`api-dev.tooplay.app`) `/v3/api-docs`에 위 경로와 응답 스키마가 보인다.
- 새 에러 코드가 있으면 코드와 의미를 알려 주세요. 앱 문구 파일에 추가한다.
