'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { ChevronLeftIcon, ImageIcon, RefreshIcon } from '@/components/icons';
import { api, Character, Conversation, tokenStore } from '@/lib/api';
import styles from '@/styles/create.module.css';

type Gender = '여자' | '남자';

const GENDERS: Gender[] = ['여자', '남자'];
const AGES = ['20대 초반', '20대 후반', '30대 초반', '30대 후반'];
const PERSONALITIES = ['다정함', '장난기 많음', '차분함', '활발함', '츤데레', '듬직함', '엉뚱함', '수줍음', '지적임', '섬세함'];
const HOBBIES = ['카페 투어', '영화', '음악', '게임', '운동', '요리', '독서', '여행', '반려동물', '사진'];
const RELATIONSHIPS = ['같은 회사 동료', '대학 동기', '소개팅', '단골 카페 직원', '어릴 적 친구', '직접 입력'];
const MAX_PICKS = 3;

// 이름은 사용자가 입력하지 않고 자동 생성 — "다른 이름"으로 다시 받는다
const NAMES: Record<Gender, string[]> = {
  여자: ['서연', '지우', '하은', '수아', '윤서', '채원', '예린', '다인', '소윤', '나은'],
  남자: ['도윤', '시우', '하준', '은우', '지호', '서준', '현우', '준서', '태윤', '이안'],
};

const STEPS = [
  { title: '어떤 사람을 만나고 싶나요?', caption: '고른 내용으로 캐릭터가 만들어져요' },
  { title: '어떤 성격이면 좋을까요?', caption: `최대 ${MAX_PICKS}개까지 고를 수 있어요` },
  { title: '함께 좋아할 취미는요?', caption: `최대 ${MAX_PICKS}개까지 고를 수 있어요` },
  { title: '어떻게 만난 사이일까요?', caption: '첫 대화의 분위기가 달라져요' },
  { title: '이런 사람을 만나게 돼요', caption: '대화하며 점점 가까워지면 말을 놓기도 해요' },
];

function pickName(gender: Gender, except?: string) {
  const candidates = NAMES[gender].filter((n) => n !== except);
  return candidates[Math.floor(Math.random() * candidates.length)];
}

/** 받침 유무에 따라 "이에요/예요" */
function withCopula(name: string) {
  const code = name.charCodeAt(name.length - 1) - 0xac00;
  const hasBatchim = code >= 0 && code <= 11171 && code % 28 !== 0;
  return `${name}${hasBatchim ? '이에요' : '예요'}`;
}

function ChipGroup({
  label,
  options,
  selected,
  onToggle,
  max,
}: {
  label: string;
  options: string[];
  selected: string[];
  onToggle: (value: string) => void;
  max?: number;
}) {
  const full = max !== undefined && selected.length >= max;
  return (
    <fieldset className={styles.group}>
      <legend className={styles.groupLabel}>{label}</legend>
      <div className={styles.chips}>
        {options.map((option) => {
          const on = selected.includes(option);
          return (
            <button
              key={option}
              type="button"
              className={styles.chip}
              aria-pressed={on}
              disabled={full && !on}
              onClick={() => onToggle(option)}
            >
              {option}
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}

export default function NewCharacterPage() {
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [gender, setGender] = useState<Gender | null>(null);
  const [age, setAge] = useState<string | null>(null);
  const [personality, setPersonality] = useState<string[]>([]);
  const [hobbies, setHobbies] = useState<string[]>([]);
  const [relationship, setRelationship] = useState<string | null>(null);
  const [customRelationship, setCustomRelationship] = useState('');
  const [name, setName] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!tokenStore.get()) router.replace('/login');
  }, [router]);

  const toggle = (list: string[], set: (v: string[]) => void) => (value: string) =>
    set(list.includes(value) ? list.filter((v) => v !== value) : [...list, value]);

  const relationshipText =
    relationship === '직접 입력' ? customRelationship.trim() : (relationship ?? '');

  const canProceed = [
    gender !== null && age !== null,
    personality.length > 0,
    hobbies.length > 0,
    relationshipText.length > 0,
    true,
  ][step];

  function next() {
    if (step === 3 && gender) setName(pickName(gender));
    setStep(step + 1);
  }

  function back() {
    if (step === 0) router.push('/characters');
    else setStep(step - 1);
  }

  async function create() {
    if (!gender) return;
    setSubmitting(true);
    setError('');
    try {
      const character = await api<Character>('/characters', {
        method: 'POST',
        body: JSON.stringify({
          name,
          // 말투는 고르지 않음: 존댓말로 시작해 친밀도에 따라 반말로
          greeting: `처음 뵙겠습니다! 저는 ${withCopula(name)}. 만나서 반가워요.`,
          persona: {
            gender,
            age,
            personality,
            hobbies,
            relationship: relationshipText,
            speechStyle: '처음엔 존댓말을 쓰다가, 대화하며 친해지면 자연스럽게 반말로 바꿈',
          },
        }),
      });
      const conversation = await api<Conversation>('/conversations', {
        method: 'POST',
        body: JSON.stringify({ characterId: character.id }),
      });
      router.replace(`/chat/${conversation.id}`);
    } catch (err) {
      setError((err as Error).message);
      setSubmitting(false);
    }
  }

  const { title, caption } = STEPS[step];
  const isResult = step === STEPS.length - 1;

  return (
    <main className={styles.page}>
      <header className={styles.header}>
        <button type="button" className={styles.iconButton} onClick={back} aria-label="이전">
          <ChevronLeftIcon />
        </button>
        <div
          className={styles.progress}
          role="progressbar"
          aria-label="캐릭터 만들기 진행"
          aria-valuemin={1}
          aria-valuemax={STEPS.length}
          aria-valuenow={step + 1}
        >
          <div className={styles.progressFill} style={{ width: `${((step + 1) / STEPS.length) * 100}%` }} />
        </div>
        <span className={styles.stepCount}>
          {step + 1}/{STEPS.length}
        </span>
      </header>

      <div className={styles.body}>
        <div className={styles.question}>
          <h1 className={styles.title}>{title}</h1>
          <p className={styles.caption}>{caption}</p>
        </div>

        {step === 0 && (
          <>
            <ChipGroup
              label="성별"
              options={GENDERS}
              selected={gender ? [gender] : []}
              onToggle={(v) => setGender(v as Gender)}
            />
            <ChipGroup label="나이" options={AGES} selected={age ? [age] : []} onToggle={setAge} />
          </>
        )}

        {step === 1 && (
          <ChipGroup
            label="성격"
            options={PERSONALITIES}
            selected={personality}
            onToggle={toggle(personality, setPersonality)}
            max={MAX_PICKS}
          />
        )}

        {step === 2 && (
          <ChipGroup
            label="취미"
            options={HOBBIES}
            selected={hobbies}
            onToggle={toggle(hobbies, setHobbies)}
            max={MAX_PICKS}
          />
        )}

        {step === 3 && (
          <>
            <ChipGroup
              label="관계"
              options={RELATIONSHIPS}
              selected={relationship ? [relationship] : []}
              onToggle={setRelationship}
            />
            {relationship === '직접 입력' && (
              <textarea
                className={styles.textarea}
                aria-label="관계 직접 입력"
                placeholder="예: 같은 동네에 사는 이웃, 매일 아침 버스에서 마주침"
                maxLength={200}
                value={customRelationship}
                onChange={(e) => setCustomRelationship(e.target.value)}
              />
            )}
          </>
        )}

        {isResult && gender && (
          <>
            <div className={styles.portrait}>
              <ImageIcon size={28} />
              이미지는 준비 중이에요
            </div>
            <div className={styles.nameRow}>
              <p className={styles.name}>{name}</p>
              <button type="button" className={styles.rerollButton} onClick={() => setName(pickName(gender, name))}>
                <RefreshIcon size={16} />
                다른 이름
              </button>
            </div>
            <div className={styles.badges}>
              {[gender, age, ...personality, ...hobbies, relationshipText].map((tag) => (
                <span key={tag} className={styles.badge}>
                  {tag}
                </span>
              ))}
            </div>
            <p className={styles.greeting}>처음 뵙겠습니다! 저는 {withCopula(name)}. 만나서 반가워요.</p>
          </>
        )}
      </div>

      <div className={styles.footer}>
        {error && (
          <p className={styles.error} role="alert">
            {error}
          </p>
        )}
        <button
          type="button"
          className={styles.next}
          disabled={!canProceed || submitting}
          onClick={isResult ? create : next}
        >
          {isResult ? (submitting ? '만드는 중…' : '대화 시작하기') : '다음'}
        </button>
      </div>
    </main>
  );
}
