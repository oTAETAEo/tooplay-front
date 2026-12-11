import type { GraphChannel, PostDetail } from '../types';

function channel(unit: string, avg: number, max: number, values: number[]): GraphChannel {
  return {
    unit,
    xAxisUnit: 'sec',
    avg,
    max,
    graph: values.map((v, i) => ({ t: i * 60, v })),
  };
}

/** 글 상세 시안(제동은옵션)과 같은 값의 상세 응답 */
export function makePostDetail(overrides: Partial<PostDetail> = {}): PostDetail {
  return {
    id: 1,
    map: {
      encoded_polyline: '_p~iF~ps|U_ulLnnqC_mqNvxq`@',
      start: { lat: 38.5, lng: -120.2 },
      end: { lat: 43.252, lng: -126.453 },
    },
    images: [
      {
        type: 'PHOTO',
        url: 'https://example.com/photo.jpg',
        thumbnail_url: null,
        order: 0,
      },
    ],
    author: { id: 7, nickname: '제동은옵션', profile_image_url: null },
    location: '경기도 성남시 분당구 삼평동',
    created_at: '2025-01-01T14:55:00Z',
    title: 'Great Ride!',
    content: 'Great Ride! 오늘도 즐겁게 달렸습니다.',
    stats: [
      { key: 'distance', label: '거리', value: 42500, unit: 'km' },
      { key: 'total_elevation_gain', label: '총 고도', value: 334, unit: 'm' },
      { key: 'moving_time', label: '운동시간', value: 4350, unit: null },
      { key: 'avg_speed', label: '평균 속도', value: 21, unit: 'km/h' },
      { key: 'avg_power', label: '평균 파워', value: 104, unit: 'W' },
      { key: 'calories', label: '칼로리', value: 1345, unit: 'Cal' },
    ],
    type: 'Cycling',
    device: { name: 'Wahoo ELEMNT BOLT' },
    dataSource: null,
    social: { likeCount: 170, commentCount: 15, isLiked: false, isFollowing: false, url: null },
    power: channel('W', 104, 596, [90, 120, 300, 596, 110]),
    heart_rate: channel('bpm', 156, 199, [120, 150, 170, 199, 160]),
    speed: channel('km/h', 21, 30, [18, 22, 30, 25, 20]),
    cadence: channel('rpm', 65, 125, [60, 70, 125, 80, 55]),
    pace: null,
    elevation: {
      unit: 'm',
      xAxisUnit: 'm',
      total_gain: 2334,
      max: 75,
      graph: [0, 1000, 2000, 3000, 4000].map((t, i) => ({ t, v: [10, 40, 75, 50, 20][i] ?? 0 })),
    },
    ...overrides,
  };
}
