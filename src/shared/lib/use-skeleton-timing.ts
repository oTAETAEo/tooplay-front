import { useEffect, useRef, useState } from 'react';

/**
 * 이 시간 안에 끝나면 스켈레톤을 보이지 않는다. 0.1~0.2초는 사람이 "바로"로 느끼는 시간이라,
 * 그 사이에 뼈대가 번쩍 나왔다 사라지면 기다림보다 깜빡임으로 보인다
 */
export const SKELETON_DELAY_MS = 200;
/** 스켈레톤이 한 번 보였으면 적어도 이만큼은 둔다. 더 짧으면 뼈대를 알아보기 전에 바뀌어 번쩍임이 된다 */
export const SKELETON_MIN_VISIBLE_MS = 500;

export type SkeletonPhase = 'blank' | 'skeleton' | 'content';

/**
 * 처음 불러오는 동안 무엇을 보일지 정한다(docs/superpowers/specs/2026-12-13-shok-skeleton-design.md "지속 시간").
 * - blank: 불러오기 시작한 직후. 아무것도 그리지 않는다
 * - skeleton: 기다리는 시간이 지났거나, 끝났지만 최소 시간을 채우는 중
 * - content: 내용(또는 에러, 빈 화면)을 그린다
 */
export function useSkeletonTiming(loading: boolean): SkeletonPhase {
  const [visible, setVisible] = useState(false);
  const shownAt = useRef(0);

  useEffect(() => {
    if (!loading || visible) return;
    const timer = setTimeout(() => {
      shownAt.current = Date.now();
      setVisible(true);
    }, SKELETON_DELAY_MS);
    return () => clearTimeout(timer);
  }, [loading, visible]);

  useEffect(() => {
    if (loading || !visible) return;
    const remaining = SKELETON_MIN_VISIBLE_MS - (Date.now() - shownAt.current);
    const timer = setTimeout(() => setVisible(false), Math.max(0, remaining));
    return () => clearTimeout(timer);
  }, [loading, visible]);

  return visible ? 'skeleton' : loading ? 'blank' : 'content';
}
