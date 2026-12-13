# 백엔드 요청: 사진 보기용 크기와 세로 영상 압축 기준

- 1차 작성: 2026-12-13
- 검토 반영: 2026-12-13, "썸네일 사진 화질 개선" 세션 검토(backend `origin/develop` dd976af7 기준, 로컬 측정). 크기 기준을 짧은 변으로 바꾸고, S3 키와 주소 구분, 서버 검증·삭제 경로, 백필, 빠진 응답, HDR 영상 위험을 더했다.

홈 피드, 글 상세, 쇽에서 사진을 볼 때 앱은 지금 **올린 원본 사진**(`media.url`)을 그대로 받는다. 미디어 처리 Lambda(`deploy/media-processing/lambda/app.py`의 `process_photo`)가 사진은 썸네일(`thumbnail.webp`)만 만들고, `url`에는 원본 키를 넣기 때문이다. 앱은 편집하지 않은 사진을 원본 그대로 올리므로, 휴대폰 사진이면 장당 수 MB가 된다. 검토 세션 측정으로는 보기용 사진을 쓰면 피드 사진 한 장의 전송량이 원본보다 약 95% 준다.

아래 두 가지(필요하면 세 번째까지)를 부탁해요.

## 가장 중요한 것: 운영 중인 앱에 문제가 없게

출시된 앱(운영 앱)이 지금도 같은 서버, 같은 S3, 같은 CloudFront를 쓴다. 새 앱이 나오기 전까지 운영 앱은 아무것도 바뀌지 않은 것처럼 동작해야 한다.

- **`url`과 `thumbnailUrl`의 뜻을 바꾸지 않는다.** 사진의 `url`은 계속 원본이다. 보기용 사진은 **새 필드**로만 준다. 이미 있는 필드의 이름, 타입, null 여부를 바꾸거나 빼지 않는다.
- **v1 응답에 새 필드를 더해도 된다(검토 확인).** 운영 앱은 Expo/RN이라 iOS, Android 모두 같은 JS 코드로 `JSON.parse`하고, 응답을 스키마로 검증하지 않는다(zod는 폼에서만 쓴다). #469가 v1 조회 API 6개에 필드를 더해 #479로 운영에 배포됐을 때(2026-11-19)도 문제가 없었다. 출시 버전 태그에서 한 번 더 확인하면 확실하다.
- **이미 있는 S3 파일을 덮어쓰지 않는다.** 원본(`media/originals/...`)과 지금의 `thumbnail.webp`, `compressed.mp4`는 그대로 둔다. 보기용 사진은 새 키에 만든다. 기존 파일은 `Cache-Control: immutable`이라 덮어쓰면 CloudFront와 기기 캐시가 옛 파일을 계속 준다(`deploy/media-processing/README.md`).
- **DB 변경은 nullable 컬럼 추가만 한다.** 기존 컬럼 이름 변경, 삭제, NOT NULL 추가처럼 배포 중에 옛 코드가 깨질 수 있는 변경은 하지 않는다. 테이블을 오래 잠그는 마이그레이션은 피한다.
- **배포 순서: 서버 먼저, Lambda 나중.**
  - Lambda 결과의 `schemaVersion`은 `media-processing-result/v1` 그대로 두고 선택 필드(`displayUrl`)만 더한다.
  - 결과를 읽는 `MediaProcessingResultSqsConsumer`는 Spring Boot 기본 `ObjectMapper`(모르는 필드 무시)를 쓰므로, 운영 서버가 아직 옛 코드일 때 새 Lambda 결과가 와도 `displayUrl`만 무시하고 READY가 된다(검토 확인. Destination 레코드의 `version`, `timestamp`도 지금 이렇게 무시된다). 이 경우를 테스트로 넣어 주세요.
  - 운영 Lambda(`tooplay-prod-media-processor`)를 바꾸기 전에 테스트 함수(`media-processing`)에서 먼저 확인한다.
- **보기용 사진은 실패해도 글은 READY.** 보기용 생성은 `try/except`로 감싸서, 실패하면 `displayUrl = null`로 썸네일과 원본만으로 READY가 되게 한다. 보기용 생성의 실패가 썸네일 생성으로 번지지 않게 한다(예: 1억 7,800만 화소가 넘으면 Pillow가 거부한다. 기존 동작).
- 기존 테스트가 그대로 통과하는지, `displayUrl`이 없는 결과(옛 Lambda)도 지금처럼 처리되는지 테스트로 확인해 주세요.

## 1. 사진 보기용 WebP (새 파생 파일과 새 응답 필드)

### 크기는 짧은 변 기준

앱은 피드 사진을 화면 폭의 정사각형에(`media-carousel.tsx`, `width × width`), 글 상세 사진도 `cover`로 꽉 채워(`photo-pager.tsx`) 가운데를 자른다. 그래서 화면에 보이는 건 사진의 **짧은 변**이다. 긴 변을 기준으로 줄이면 세로 스크린샷(1284×2778)이 666×1440이 되어 1290px 화면에서 약 1.9배 늘어나 흐려진다. 썸네일을 긴 변 300px로 만들던 문제(#553)와 같은 실수다.

### Lambda

사진(PHOTO)을 처리할 때 썸네일과 함께 보기용 WebP를 하나 더 만든다.

- 키: `media/derived/posts/{memberId}/{postId}/media/{mediaId}/display.webp`
- 크기: **짧은 변 1080**, 긴 변 최대 2560, 원본보다 키우지 않는다. 환경 변수 `DISPLAY_SHORT_SIDE`(기본 1080), `DISPLAY_MAX_LONG_SIDE`(기본 2560).
- 품질: WebP 품질 80(`DISPLAY_WEBP_QUALITY`, 기본 80).
- 만드는 법: `thumbnail.py`의 `make_thumbnail(image, short_side, max_long_side)`를 그대로 쓴다(EXIF 회전, JPEG 축소 디코딩, 모드 변환이 이미 들어 있다). 이미지를 한 번만 디코딩하고, 보기용을 만든 뒤 그걸로 썸네일을 만들면 빠르다.
- 삼성 사진(MPO): `make_thumbnail`의 축소 디코딩 조건(`format == "JPEG"`)에 `"MPO"`도 넣는다. 빠지면 MPO를 전체 디코딩한다(실측 248MB, 3초). 기존 썸네일에도 좋은 변경이다.
- 헤더: `upload_file`이 이미 `Content-Type`과 `Cache-Control: public, max-age=31536000, immutable`을 붙이므로 따로 할 일이 없다.
- 동영상(VIDEO)은 만들지 않는다(보기용은 `compressed.mp4`).
- 결과에 `displayUrl`을 더한다. 값은 `url`, `thumbnailUrl`처럼 **S3 키**(`media/derived/...`)다. 사진만 있고, 동영상이나 생성 실패면 null.

검토 세션 측정(로컬 Mac, Pillow 12.2. Lambda 1024MB는 CPU가 느려 시간은 2~3배로 본다):

| 원본                                      | 보기용 결과 | 크기                        | 시간      | 메모리            |
| ----------------------------------------- | ----------- | --------------------------- | --------- | ----------------- |
| 24MP JPEG(5712×4284, 7~8MB)               | 1080×1440   | 300~400KB (q75면 250~345KB) | 0.7~0.8초 | 260MB             |
| 1284×2778 스크린샷                        | 1080×2337   | 35KB                        | –         | –                 |
| 48MP JPEG                                 | 1440×1080   | 379KB                       | –         | 81MB(축소 디코딩) |
| 48MP 전체 디코딩(PNG, HEIC와 비슷한 조건) | –           | –                           | 1.4초     | 455MB             |
| 파노라마 16000×3000                       | 2560×480    | 300KB                       | –         | –                 |

실제 Lambda(1024MB, x86)에서 잰 HEIC:

| 원본                | 메모리                          |
| ------------------- | ------------------------------- |
| 4800만 화소 HEIC    | 486MB                           |
| 파노라마 HEIC       | 481MB                           |
| 1억 800만 화소 HEIC | 962MB(자식 프로세스, 한계 근처) |

결론: 보통 사진은 지금 설정(1024MB, 180초)으로 충분하다. 다만 1억 800만 화소 HEIC는 원본 한도 20MB 안에 들어가 실제로 올라올 수 있고 1024MB에 붙는다. 이건 지금 썸네일 코드에도 있는 문제이니, **Lambda 메모리를 1536MB로 올려 주세요.** 1억 8천만 화소를 넘으면 Pillow가 `DecompressionBombError`를 내는 건 지금 동작 그대로다. 파노라마는 정사각형으로 잘리면 약간 늘어나는데, 받아들인다.

### 서버

- **검증 패턴:** `MediaProcessingResultService`의 `DERIVED_OBJECT_KEY_PATTERN`은 지금 `thumbnail.webp`와 `compressed.mp4`만 허용한다. `display.webp`를 더하되 **PHOTO일 때만, 소유 경로가 맞을 때만** 저장한다. 형식이 틀리면 미디어를 FAILED로 만들지 말고 `displayUrl`만 버리고 로그를 남긴다("그래도 READY").
- **DB:** `media`에 `display_url VARCHAR(500) NULL`(`url`, `thumbnail_url`과 같은 길이)을 더하고 S3 키를 저장한다.
- **응답:** 응답할 때만 `mediaPublicUrlPort.resolve`로 CloudFront 주소로 바꾼다(`url`, `thumbnailUrl`과 같다). 없으면 null.
- **삭제 경로(두 곳):** 빠지면 사용자가 지운 사진의 `display.webp`가 CDN에 계속 공개된다(개인정보 문제).
  - `PostEditCommandService.collectFinalObjectKeys`가 지금은 `url`과 `thumbnailUrl`만 커밋 뒤에 삭제한다. `display_url`도 넣는다.
  - `S3ObjectTransferAdapter.isValidFinalRelativePath`의 derived 허용 목록(`thumbnail.webp`, `compressed.mp4`)에 `display.webp`를 더한다. 안 그러면 삭제 요청이 `IllegalArgumentException`으로 거부되고 `deleteFinalObjectSafely`가 경고 로그만 남겨 파일이 남는다(검토 세션이 임시 테스트로 재현).

### 응답에 넣을 곳

앱이 큰 사진을 보여 주는 곳은 지금 아래 세 곳이다. 이름은 글 상세만 snake_case(`display_url`), 나머지는 `displayUrl`이다(기존 규칙).

| 응답                                                                                | 필드          |
| ----------------------------------------------------------------------------------- | ------------- |
| `GET /api/v2/post/home`의 `media[]`                                                 | `displayUrl`  |
| `GET /api/v1/post/{postId}/detail`의 미디어                                         | `display_url` |
| `GET /api/v1/post/shok`, `GET /api/v1/post/shok/{postId}`의 미디어(`MediaResponse`) | `displayUrl`  |

그 밖의 미디어 응답(`/users/{userId}/posts`의 `GetMemberPostsResponse.MediaItem`, v2 `MyPostSimpleResponse`, 처리 상태 `PostProcessingStatusResponse`, 편집 화면)은 앱이 지금 큰 사진을 보여 주지 않으므로 넣지 않아도 된다. 같이 넣는다면 같은 이름(`displayUrl`)으로 해 주세요.

예시(홈 피드 미디어 한 장):

```json
{
  "id": 129,
  "url": "https://.../media/originals/posts/17/735/media/129/original.jpg",
  "thumbnailUrl": "https://.../media/derived/posts/17/735/media/129/thumbnail.webp",
  "displayUrl": "https://.../media/derived/posts/17/735/media/129/display.webp",
  "type": "PHOTO"
}
```

### 이미 올라간 사진(백필)

원본 키로 Lambda를 다시 돌려도 `display_url`은 채워지지 않는다. `MediaProcessingResultService`는 미디어가 PROCESSING이 아니면 결과를 무시하기 때문이다(`logTerminalResult`). 파일만 생기고 DB는 null로 남는다.

백필은 급하지 않다(앱은 `displayUrl`이 null이면 원본을 쓴다). 한다면 따로 만든다:

- Lambda에 **display만 만드는 모드**: `thumbnail.webp`를 다시 쓰지 않으므로 CloudFront 무효화가 필요 없다.
- S3에 `display.webp`가 있는지 확인하고 `display_url`을 채우는 **일회성 작업**.

## 2. 세로 영상도 화면 크기로 줄이기 (Lambda 설정 변경)

지금 압축 영상은 **가로**를 `MAX_VIDEO_WIDTH`(1280)에 맞춘다. 그래서 세로 영상(1080×1920)은 가로가 1280보다 작아 거의 줄지 않는다. 앱의 영상은 대부분 세로(쇽)다.

- **짧은 변 최대 720**(`MAX_VIDEO_SHORT_SIDE`, 기본 720)으로 줄인다. 1080×1920 → 720×1280, 1920×1080 → 1280×720(지금과 같다). 원본보다 키우지 않는다.
- 홀수 원본(예: 719)을 생각해 짝수로 내린다(`trunc(min(720,iw)/2)*2`처럼).
- **CRF는 24로** 낮춘다(`VIDEO_CRF`). 720에 CRF 28을 그대로 쓰면 화면 폭(1290px)에서 글자가 눈에 띄게 뭉개진다. `veryfast`, 오디오 128k, `+faststart`는 그대로 둔다.
- 새로 올라오는 영상부터 적용한다. 기존 `compressed.mp4`는 다시 만들지 않는다(같은 키에 덮어쓰면 캐시 무효화가 필요하고, 운영 앱이 보는 영상도 바뀐다).
- 짧은 변 1080으로는 흔한 1080×1920 원본이 지금과 똑같아 줄지 않는다. 용량을 줄이려면 720이어야 한다.

검토 세션 측정(4K60 HDR 세로 4.8초 클립, 설정은 그대로):

| 기준            | 해상도    | 크기  | ffmpeg 메모리 |
| --------------- | --------- | ----- | ------------- |
| 지금(가로 1280) | 1280×2276 | 503KB | 2.07GB        |
| 짧은 변 1080    | 1080×1920 | 389KB | 1.84GB        |
| 짧은 변 720     | 720×1280  | 277KB | 1.40GB        |

화질(같은 클립, SSIM은 원본 대비 유사도, 1에 가까울수록 원본과 같다):

| 설정          | 크기  | SSIM |
| ------------- | ----- | ---- |
| 지금          | 508KB | .952 |
| 720 · CRF 28  | 172KB | .948 |
| 720 · CRF 24  | 277KB | .958 |
| 1080 · CRF 28 | 382KB | .954 |

720 · CRF 24가 지금보다 화질이 좋으면서 크기는 약 45% 줄어 이것을 고른다. 720으로 바꾸면 4K 영상이 Lambda 1024MB를 다 쓰던 문제(약 105초 걸림)도 준다. 클립 하나로 잰 결과이니, 테스트 Lambda에서 실제 쇽 영상 몇 개로 한 번 더 확인해 주세요.

### 같이 고칠 것: 아이폰 HDR 영상이 H.264 10-bit로 나온다 (기존 문제)

아이폰 HDR 영상(HEVC 10-bit HLG)을 지금 설정으로 압축하면 H.264 High 10(`yuv420p10le`)이 나온다(검토 세션이 출력 스트림으로 확인).

- **안드로이드가 위험하다.** 안드로이드 에뮬레이터(Android 17)의 AVC 디코더는 High 프로필까지만 지원하고 High 10이 없다. 재생이 안 될 수 있다.
- iOS는 위험이 낮아 보인다. Mac의 AVFoundation이 H.264 High 10을 288프레임 모두 디코딩했다. 실제 iPhone에서는 확인하지 않았다.
- 지금까지 나온 범위: 운영 `compressed.mp4` 4개는 모두 8-bit였고, 테스트 버킷에서는 media 101 하나만 10-bit였다.

- ffmpeg에 `-pix_fmt yuv420p`를 더한다.
- 가능하면 HLG→SDR 톤 매핑도 한다(안 하면 색이 바래 보일 수 있다). Lambda의 ffmpeg 7.0.2 static에 `zscale`과 `tonemap`이 있어 할 수 있다. 4K HDR 기준 90.7초, 472MB였다.
- 테스트 서버의 post 190 / media 101(4K HDR `.mov`)로 고치기 전과 후를 실제 기기에서 재생해 본다.

## 3. (선택) 원본 파일에도 캐시 헤더

글 미디어 원본을 `tmp`에서 `originals`로 복사할 때 `Cache-Control`을 붙이지 않아, CloudFront 응답에 캐시 헤더가 없다(테스트 CDN, 운영 원본 모두 `head-object`로 확인). 원본은 키가 바뀌지 않으므로 `public, max-age=31536000, immutable`을 붙이면 기기와 CDN이 더 오래 캐시한다. 1번이 끝나면 앱이 원본을 덜 받으므로 급하지 않다.

- 고칠 곳은 **`S3MediaProcessingStorageAdapter.copyObject`**다. 이미 `MetadataDirective.REPLACE`로 metadata와 `contentType`을 다시 넣고 있어 `.cacheControl(...)`만 더하면 된다.
- **`S3ObjectTransferAdapter`는 건드리지 않는다.** Lambda가 원본 metadata의 `media-batch-id`와 `media-type`을 반드시 읽는데, 거기에 metadata 없이 `REPLACE`를 걸면 모든 업로드 처리가 실패한다.

## 참고

- 검토 세션 확인: 운영과 같은 스프링 `ObjectMapper`가 `displayUrl`과 AWS 필드가 붙은 Lambda 결과도 READY로 처리하고 메시지를 지웠다(main, develop 코드 같음). 기존 미디어 테스트 36개가 통과했고, 재처리 결과를 무시하는 것도 기존 테스트로 확인했다.
- 출시 앱이 모르는 응답 필드를 무시한다는 근거: 최근 14일 운영 로그에서 `dataSource`가 이미 들어간 v1 글 상세 152건(18명)과 쇽 117건(43명)이 모두 200이었다.
- 운영 사진 23장 기준으로 보기용 사진은 원본 합계 17.6MB를 0.8MB로 줄인다(96%). 운영 JPG 19장은 400×400이다.

- 썸네일 480/75는 운영 Lambda 설정이고, 테스트 Lambda는 아직 600/82다.

## 앱이 할 일

- 홈 피드, 글 상세, 쇽의 사진에 `displayUrl ?? url`(글 상세는 `display_url ?? url`)을 쓴다. 새 필드가 없거나 null이면 지금처럼 원본을 쓰므로, 서버를 먼저 배포해도 앱은 문제없다.
- 격자(프로필, 검색)는 지금처럼 `thumbnail.webp`를 쓴다.

끝나면 실제로 정한 필드 이름, 키, 크기와 품질 설정, PR 링크를 알려 주세요.
