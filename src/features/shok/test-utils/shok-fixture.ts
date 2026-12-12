import type { ShokFeedPage, ShokPost } from '../types';

/** 시안(docs/design/shok-mockup.png)의 글 하나. 테스트마다 필요한 값만 바꿔 쓴다. */
export function makeShokPost(overrides: Partial<ShokPost> = {}): ShokPost {
  return {
    id: 1,
    createdAt: '2025-01-01T14:55:00Z',
    author: { userId: 7, nickname: '제동은옵션', profile_image_url: 'https://cdn.test/me.png' },
    location: { address: '경기도 성남시 분당구 삼평동' },
    dataSource: { provider: 'GARMIN', deviceName: 'Garmin Edge 840' },
    activity: {
      title: 'Today 2026-01-01',
      body: '나의 주행은 오늘도 진화를 멈추지 않았습니다.',
      tags: [],
    },
    media: [
      {
        id: 11,
        url: 'https://cdn.test/ride.mp4',
        thumbnailUrl: 'https://cdn.test/ride.jpg',
        type: 'VIDEO',
      },
    ],
    map: null,
    social: {
      likeCount: 253000,
      commentCount: 1139,
      isLiked: false,
      isFollowing: false,
      url: 'https://tooplay.app/p/1',
    },
    ...overrides,
  };
}

export function makeShokPage(posts: ShokPost[], page = 0, hasNext = false): ShokFeedPage {
  return { activitySimples: posts, page, size: 20, hasNext };
}
