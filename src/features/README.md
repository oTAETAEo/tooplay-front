# features

기능 단위 폴더. 기능 하나에 화면 조각, 상태, API, 타입을 함께 둔다.

```
features/rides/
  components/ride-card.tsx   화면 조각
  use-rides.ts               상태 (화면이 쓰는 훅)
  rides-api.ts               데이터 계층 (shared/api/client 사용)
  types.ts                   모델 타입
```

라우트(화면 파일)는 `src/app/`에만 두고, 여기의 컴포넌트와 훅을 가져다 쓴다.
