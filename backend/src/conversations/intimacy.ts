/**
 * 친밀도 — 내가 보낸 메시지 수로 정해지는 레벨 (Lv.1 ~ Lv.10).
 * 따로 저장하지 않고 메시지 수에서 계산해서, 대화 기록을 초기화하면 함께 초기화된다.
 */
const THRESHOLDS = [0, 10, 30, 60, 100, 150, 220, 300, 400, 520];

export const MAX_INTIMACY_LEVEL = THRESHOLDS.length;

export interface Intimacy {
  level: number;
  /** 다음 레벨까지 진행률 0~1 (최고 레벨이면 1) */
  progress: number;
}

export function intimacyFrom(userMessageCount: number): Intimacy {
  let index = 0;
  while (index + 1 < THRESHOLDS.length && userMessageCount >= THRESHOLDS[index + 1]) index++;
  const next = THRESHOLDS[index + 1];
  const progress =
    next === undefined
      ? 1
      : (userMessageCount - THRESHOLDS[index]) / (next - THRESHOLDS[index]);
  return { level: index + 1, progress: Math.round(progress * 100) / 100 };
}
