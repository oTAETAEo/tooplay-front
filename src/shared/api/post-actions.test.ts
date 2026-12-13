import { api } from './client';
import { likePost, recordPostView, unlikePost } from './post-actions';

jest.mock('./client', () => ({
  api: { post: jest.fn(), delete: jest.fn() },
}));
const mockApi = jest.mocked(api);

beforeEach(() => jest.clearAllMocks());

test('좋아요와 취소는 같은 경로에 POST, DELETE', async () => {
  await likePost(5);
  await unlikePost(5);

  expect(mockApi.post).toHaveBeenCalledWith('/api/v1/post/5/like');
  expect(mockApi.delete).toHaveBeenCalledWith('/api/v1/post/5/like');
});

test('조회 기록은 view에 POST', async () => {
  await recordPostView(9);

  expect(mockApi.post).toHaveBeenCalledWith('/api/v1/post/9/view');
});
