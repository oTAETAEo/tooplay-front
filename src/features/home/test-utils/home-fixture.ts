import type { HomeFeedPage, HomePost } from '../types';

/** 시안(docs/design/home-mockup.png)의 글 하나. 테스트마다 필요한 값만 바꿔 쓴다. */
export function makePost(overrides: Partial<HomePost> = {}): HomePost {
  return {
    id: 1,
    createdAt: '2025-01-01T14:55:00Z',
    author: { userId: 7, nickname: '제동은옵션', profile_image_url: 'https://cdn.test/me.png' },
    location: { address: '경기도 성남시 분당구 삼평동' },
    dataSource: { provider: 'GARMIN', deviceName: 'Garmin Edge 840' },
    activity: {
      title: 'Great Ride! 나의 주행은 오늘도 진화를 거듭한다',
      body: '전체 주행 거리와 시간 대비 심박수의 변화 폭이 뚜렷하여, 중간 중간간 중간 중간간 중간간 중간',
      tags: [],
    },
    media: [{ id: 11, url: 'https://cdn.test/ride.jpg', thumbnailUrl: null, type: 'PHOTO' }],
    stats: { distanceKm: 227.94, elevGainM: 2227, caloriesCal: 2345 },
    map: {
      encodedPolyline: '_p~iF~ps|U_ulLnnqC_mqNvxq`@',
      start: { lat: 38.5, lng: -120.2 },
      end: { lat: 43.252, lng: -126.453 },
    },
    social: { likeCount: 170, commentCount: 15, isLiked: false, url: 'https://tooplay.app/p/1' },
    ...overrides,
  };
}

export function makePage(posts: HomePost[], page = 0, hasNext = false): HomeFeedPage {
  return { activitySimples: posts, page, size: 20, hasNext };
}
