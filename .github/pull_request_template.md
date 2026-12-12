## 무엇을 바꿨나

-

## 왜

-

## 시뮬레이터 화면

<!--
화면을 바꿨다면 시뮬레이터 사진이나 영상을 이 아래에 끌어다 놓는다(웹에서만 올릴 수 있다).
바꾸기 전과 후를 함께 두면 좋다. 사진이 없으면 "PR 화면 확인" 체크가 실패한다.
화면이 바뀌지 않는 PR은 사진 대신 `no-ui` 라벨을 붙인다.
다크 모드 사진도 함께 넣고 머리 칸에 "(다크)"를 쓴다(xcrun simctl ui <내 기기> appearance dark). 없으면 체크가 실패한다.
라이트로 고정된 가입 흐름(스플래시, 로그인, 약관, 가입 프로필 등록)만 바꿨다면 `light-only` 라벨을 붙인다.

사진은 <img width="240">으로 줄이고 height는 지운 뒤 표 한 줄에 세 장까지 나란히 둔다.
끌어다 놓으면 원본 크기(width="1206" height="2622")로 붙으니 꼭 고친다. 크면 체크가 실패한다.
| 홈 (전) | 홈 (후) | 홈 (후, 다크) |
|---|---|---|
| <img width="240" alt="home-before" src="..." /> | <img width="240" alt="home-after" src="..." /> | <img width="240" alt="home-after-dark" src="..." /> |
-->

## 확인

- [ ] `npm run typecheck`, `npm run lint`, `npm run format:check` 통과
- [ ] `npm test` 통과
