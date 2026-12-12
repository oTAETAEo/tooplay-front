import { render, screen } from '@testing-library/react-native';
import { createRef, type ComponentRef } from 'react';
import type { TextInput } from 'react-native';

import { setupI18n } from '@/shared/i18n';

import { SEARCH_KEYWORD_MAX, SearchBar } from './search-bar';

beforeAll(() => setupI18n('ko'));

describe('SearchBar', () => {
  it('입력칸은 검색어를 100자까지만 받는다', async () => {
    await render(
      <SearchBar
        value=""
        onChangeText={jest.fn()}
        focused={false}
        onFocus={jest.fn()}
        onCancel={jest.fn()}
        onSubmit={jest.fn()}
        onBookmarkPress={jest.fn()}
        inputRef={createRef<ComponentRef<typeof TextInput>>()}
      />,
    );

    expect(SEARCH_KEYWORD_MAX).toBe(100);
    expect(screen.getByLabelText('검색').props.maxLength).toBe(100);
  });
});
