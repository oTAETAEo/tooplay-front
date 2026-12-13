# 백엔드 요청: 프로필 격자 쇽 탭 거르기와 조회수

앱 프로필 아래 격자를 인스타그램 프로필의 격자 | 릴스 탭처럼 **전체 | 쇽** 두 탭으로 나누고, 칸마다 왼쪽 아래에 조회수를 보인다. 지금 쓰는 갤러리 v2 두 경로에 아래 두 가지를 더해 주세요.

- 내 격자: `GET /api/v2/users/me/profile/gallery?cursor&size`
- 남의 격자: `GET /api/v2/users/{userId}/profile/gallery?cursor&size` (2026-12-12에 요청한 경로. 아직 없으면 이 경로부터)

## 가장 중요한 것: 운영 중인 앱에 문제가 없게

출시된 앱(운영 앱)이 지금도 서버를 쓰고 있다. 새 앱이 나오기 전까지 운영 앱은 아무것도 바뀌지 않은 것처럼 동작해야 한다.

- **v1은 손대지 않는다.** 운영 앱이 쓰는 `GET /api/v1/users/me/profile/gallery`, `GET /api/v1/my/shok` 등 v1 경로의 요청, 응답, 정렬, 커서, 에러 코드를 바꾸지 않는다. 같은 서비스·쿼리를 v1과 v2가 함께 쓴다면, v2만 바뀌도록 나눠서 고친다.
- **v2도 더하기만 한다.** 이미 있는 필드의 이름, 타입, 뜻, null 여부를 바꾸거나 빼지 않는다. `type`을 보내지 않은 요청은 지금과 똑같은 결과(모든 글, 같은 순서, 같은 커서)를 준다.
- **DB 변경이 필요하면 뒤로 호환되게.** 컬럼·인덱스 추가만 하고, 기존 컬럼 이름 변경·삭제·NOT NULL 추가처럼 배포 중에 옛 코드가 깨질 수 있는 변경은 하지 않는다. 마이그레이션이 테이블을 오래 잠그지 않는지 확인한다.
- **성능.** 조회수를 붙이면서 칸마다 따로 조회하지 않는다(N+1 없이 한 번에). 운영 앱이 같이 쓰는 테이블이라 느려지면 운영 앱도 느려진다.
- **배포 순서.** 서버를 먼저 배포해도 된다. 새 앱은 `viewCount`가 없거나 `type`을 모르는 서버에서도 동작하게 만들어 두었다(아래 "앱이 미리 해 둔 것").
- 기존 v1·v2 테스트가 그대로 통과하는지 확인하고, `type`을 보내지 않은 v2 요청이 지금과 같은 응답을 주는 테스트를 더해 주세요.

## 1. 쇽만 거르기: `type` 쿼리 (기존 API에 선택 파라미터 추가)

`GET /api/v2/users/me/profile/gallery?type=SHOK&cursor={string}&size={1~50}`
`GET /api/v2/users/{userId}/profile/gallery?type=SHOK&cursor={string}&size={1~50}`

- `type`은 선택이다. 값은 `ALL`(기본), `SHOK`.
  - 없거나 `ALL`: 지금과 똑같다.
  - `SHOK`: 지금 쇽에 올라가 있는 글(`isShok = true`인 글)만 준다. 사진 글도 쇽이면 넣는다.
- 그 밖의 거르기 조건(삭제·아카이브 제외, 처리 중인 글 제외, 남의 격자의 볼 권한 `canViewProfileContents`, 차단 관계)은 `ALL`과 같다.
- 정렬은 `ALL`과 같다(최신순).
- 커서는 쇽 목록 안에서 이어지게 만든다. 앱은 받은 `nextCursor`를 해석하지 않고 그대로 `cursor`로 보낸다. 마지막 페이지면 `nextCursor: null`, `hasNext: false`.
- `ALL`/`SHOK`가 아닌 값은 다른 잘못된 파라미터와 같은 검증 에러 코드를 준다.
- 응답 모양은 `ALL`과 같다.

## 2. 칸에 조회수: `viewCount` (기존 응답에 필드 추가)

갤러리 v2 `items[]` 칸마다 `viewCount`(int64, 0 이상)를 더한다. `type`과 상관없이, 내 격자와 남의 격자 모두 준다.

- 값은 `POST /api/v1/post/{postId}/view`로 올리는 그 조회수다(검색 탭 쇽 격자의 `viewCount`와 같은 값).
- 사진 글, 영상 글 모두 준다. 앱은 모든 칸에 보인다.
- 아직 한 번도 안 봤으면 `0`(null 아님).

응답 `data`:

```json
{
  "items": [
    {
      "postId": 735,
      "title": "아침 라이딩",
      "thumbnail": "https://cdn.example.com/.../thumb.webp",
      "contentType": "VIDEO",
      "mediaCount": 2,
      "isShok": true,
      "viewCount": 4050000
    }
  ],
  "nextCursor": "NzM1",
  "hasNext": true
}
```

`viewCount` 말고는 지금 응답과 같다.

## 앱이 미리 해 둔 것

- `type=SHOK`을 모르는 서버가 모든 글을 주면, 앱이 `isShok`으로 한 번 더 걸러 쇽 탭에 다른 글이 섞이지 않게 한다(거른 페이지가 비면 다음 페이지를 이어 받는다). 서버가 걸러 주면 앱의 거르기는 아무것도 하지 않는다.
- `viewCount`가 없으면(필드가 없거나 null) 칸에 조회수를 그리지 않는다.
- 앱 코드: `src/features/profile/api.ts`(`getMyProfileShokGrid`, `getUserProfileShokGrid`), `src/features/profile/types.ts`(`ProfileGridItem.viewCount`).
- 쿼리 이름 `type`, 값 `SHOK`는 앱에서 먼저 정했다. 다른 이름이 낫다면 알려 주세요. 앱은 `api.ts` 한 곳만 고친다.
