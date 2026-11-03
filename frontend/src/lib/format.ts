import type { Persona } from './api';

const time = new Intl.DateTimeFormat('ko-KR', { hour: 'numeric', minute: '2-digit' });
const fullDate = new Intl.DateTimeFormat('ko-KR', {
  year: 'numeric',
  month: 'long',
  day: 'numeric',
  weekday: 'long',
});

const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
const DAY_MS = 24 * 60 * 60 * 1000;

/** 말풍선 옆 시각 — "오후 9:12" */
export const formatTime = (iso: string) => time.format(new Date(iso));

/** 날짜 구분선 — "2026년 10월 26일 월요일" */
export const formatFullDate = (iso: string) => fullDate.format(new Date(iso));

export const isSameDay = (a: string, b: string) =>
  startOfDay(new Date(a)) === startOfDay(new Date(b));

/** 대화 목록 시각 — 오늘은 시각, 어제는 "어제", 올해는 "10월 20일", 그 전은 "2025.10.20" */
export function formatListTime(iso: string) {
  const date = new Date(iso);
  const days = (startOfDay(new Date()) - startOfDay(date)) / DAY_MS;
  if (days === 0) return time.format(date);
  if (days === 1) return '어제';
  if (date.getFullYear() === new Date().getFullYear()) {
    return `${date.getMonth() + 1}월 ${date.getDate()}일`;
  }
  return formatDot(iso);
}

/** "오늘" / "어제" / "10.20" */
export function formatRelativeDay(iso: string) {
  const date = new Date(iso);
  const days = (startOfDay(new Date()) - startOfDay(date)) / DAY_MS;
  if (days === 0) return '오늘';
  if (days === 1) return '어제';
  return `${date.getMonth() + 1}.${date.getDate()}`;
}

/** "2026.10.26" */
export function formatDot(iso: string) {
  const d = new Date(iso);
  return `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, '0')}.${String(d.getDate()).padStart(2, '0')}`;
}

/** 캐릭터 한 줄 소개 — "26세 · 연인" */
export function personaSummary(persona: Persona) {
  const age = typeof persona.age === 'number' ? `${persona.age}세` : persona.age;
  return [age, persona.relationship].filter(Boolean).join(' · ');
}

/** 성격 · 취미 태그 */
export function personaTags(persona: Persona) {
  const list = (v: unknown) => (Array.isArray(v) ? v.map(String) : []);
  return [...list(persona.personality), ...list(persona.hobbies)];
}
