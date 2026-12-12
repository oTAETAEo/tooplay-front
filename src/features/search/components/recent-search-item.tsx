import type { RecentSearch, SearchUser } from '../types';
import { KeywordRow } from './keyword-row';
import { PersonRow } from './person-row';

type RecentSearchItemProps = {
  item: RecentSearch;
  onPressUser: (user: SearchUser) => void;
  onPressKeyword: (keyword: string) => void;
  onRemove: (recentId: number) => void;
};

/** 최근 검색 한 줄. 사람(USER)이면 사람 줄, 검색어(KEYWORD)면 검색어 줄로 그린다(검색 탭과 모두 보기가 함께 쓴다) */
export function RecentSearchItem({
  item,
  onPressUser,
  onPressKeyword,
  onRemove,
}: RecentSearchItemProps) {
  return item.type === 'USER' ? (
    <PersonRow user={item.user} onPress={onPressUser} onRemove={() => onRemove(item.recentId)} />
  ) : (
    <KeywordRow
      keyword={item.keyword}
      onPress={onPressKeyword}
      onRemove={() => onRemove(item.recentId)}
    />
  );
}
