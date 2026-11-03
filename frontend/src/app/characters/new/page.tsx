'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { ChevronLeftIcon, RefreshIcon, SparkleIcon } from '@/components/icons';
import { api, Character, Conversation, Persona } from '@/lib/api';
import { withCopula } from '@/lib/korean';
import { useRequireAuth } from '@/lib/session';
import styles from '@/styles/create.module.css';

type Gender = '여성' | '남성' | '기타';

const GENDERS: Gender[] = ['여성', '남성', '기타'];
const MIN_AGE = 20;
const MAX_AGE = 60;
const RELATIONSHIPS = ['연인', '썸', '소꿉친구', '직장 동료'];
const PERSONALITIES = ['다정한', '츤데레', '장난스러운', '차분한', '활발한', '지적인', '수줍은', '시크한'];
const HOBBIES = ['카페 투어', '게임', '영화', '운동', '독서', '요리', '여행', '음악'];
const MAX_PERSONALITY = 3;
const MAX_HOBBIES = 5;
const MAX_EXTRA = 300;

const LOOKS: Record<Gender, { hair: string[]; vibe: string[] }> = {
  여성: { hair: ['긴 생머리', '단발', '웨이브', '묶은 머리'], vibe: ['청순', '캐주얼', '시크', '귀여운'] },
  남성: { hair: ['짧은 머리', '댄디컷', '투블럭', '장발'], vibe: ['댄디', '캐주얼', '시크', '듬직한'] },
  기타: { hair: ['짧은 머리', '단발', '긴 머리', '웨이브'], vibe: ['캐주얼', '시크', '귀여운', '차분한'] },
};

// 이름은 사용자가 입력하지 않고 자동으로 짓는다 — "다른 이름"으로 다시 받기
const NAMES: Record<Gender, string[]> = {
  여성: ['서연', '지우', '하은', '수아', '윤서', '채원', '예린', '다인', '소윤', '나은'],
  남성: ['도윤', '시우', '하준', '은우', '지호', '서준', '현우', '준서', '태윤', '이안'],
  기타: ['하루', '이든', '도하', '유리', '시온', '라온', '해솔', '은솔', '단우', '세아'],
};

const STEP_COUNT = 4;

function pickName(gender: Gender, except?: string) {
  const candidates = NAMES[gender].filter((n) => n !== except);
  return candidates[Math.floor(Math.random() * candidates.length)];
}

const greetingOf = (name: string) => `처음 뵙겠습니다! 저는 ${withCopula(name)}. 오늘 하루는 어떠셨어요?`;

/** 토글 칩 묶음 — 단일 선택(max 없음)이면 다시 누르면 해제 */
function Chips({
  options,
  selected,
  onToggle,
  max,
  allowCustom,
  label,
}: {
  options: string[];
  selected: string[];
  onToggle: (value: string) => void;
  max?: number;
  allowCustom?: boolean;
  label: string;
}) {
  const [adding, setAdding] = useState(false);
  const [custom, setCustom] = useState('');
  const full = max !== undefined && selected.length >= max;
  // 직접 입력한 항목도 칩으로 보여준다
  const all = [...options, ...selected.filter((s) => !options.includes(s))];

  function addCustom() {
    const value = custom.trim();
    if (value && !selected.includes(value) && !full) onToggle(value);
    setCustom('');
    setAdding(false);
  }

  return (
    <>
      <div className={styles.chips} role="group" aria-label={label}>
        {all.map((option) => {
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
        {allowCustom && !adding && (
          <button type="button" className={styles.chipAdd} disabled={full} onClick={() => setAdding(true)}>
            + 직접 입력
          </button>
        )}
      </div>
      {adding && (
        <div className={styles.customRow}>
          <input
            autoFocus
            aria-label={`${label} 직접 입력`}
            maxLength={20}
            value={custom}
            onChange={(e) => setCustom(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
                e.preventDefault();
                addCustom();
              }
            }}
          />
          <button type="button" className={styles.customAdd} onClick={addCustom}>
            추가
          </button>
        </div>
      )}
    </>
  );
}

export default function NewCharacterPage() {
  const router = useRouter();
  const { onError } = useRequireAuth();
  const [step, setStep] = useState(0);

  const [gender, setGender] = useState<Gender>('여성');
  const [age, setAge] = useState('25');
  const [relationship, setRelationship] = useState<string | null>(null);
  const [customRelationship, setCustomRelationship] = useState('');
  const [job, setJob] = useState('');
  const [personality, setPersonality] = useState<string[]>([]);
  const [hobbies, setHobbies] = useState<string[]>([]);
  const [extra, setExtra] = useState('');
  const [hair, setHair] = useState<string | null>(null);
  const [vibe, setVibe] = useState<string | null>(null);
  const [appearance, setAppearance] = useState('');
  const [name, setName] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const toggleMany = (list: string[], set: (v: string[]) => void) => (value: string) =>
    set(list.includes(value) ? list.filter((v) => v !== value) : [...list, value]);
  const toggleOne = (current: string | null, set: (v: string | null) => void) => (value: string) =>
    set(current === value ? null : value);

  const ageNumber = Number(age);
  const ageValid = Number.isInteger(ageNumber) && ageNumber >= MIN_AGE && ageNumber <= MAX_AGE;
  const relationshipText =
    relationship === '직접 입력' ? customRelationship.trim() : (relationship ?? '');

  const canProceed = [
    ageValid && relationshipText.length > 0,
    personality.length > 0 && hobbies.length > 0,
    true,
    !!name,
  ][step];

  function changeGender(next: Gender) {
    setGender(next);
    // 성별마다 고를 수 있는 헤어·분위기가 달라서 맞지 않는 선택은 해제
    if (hair && !LOOKS[next].hair.includes(hair)) setHair(null);
    if (vibe && !LOOKS[next].vibe.includes(vibe)) setVibe(null);
  }

  function next() {
    if (step === 2) setName(pickName(gender));
    setStep(step + 1);
  }

  function back() {
    if (step === 0) router.push('/chats');
    else setStep(step - 1);
  }

  async function create() {
    setSubmitting(true);
    setError('');
    const persona: Persona = {
      gender,
      age: ageNumber,
      relationship: relationshipText,
      job: job.trim() || undefined,
      personality,
      hobbies,
      extra: extra.trim() || undefined,
      hair: hair ?? undefined,
      vibe: vibe ?? undefined,
      appearance: appearance.trim() || undefined,
      // 말투는 고르지 않음: 존댓말로 시작해 친밀도가 오르면 반말로
      speechStyle: '처음엔 존댓말을 쓰다가, 친밀도가 오르며 친해지면 자연스럽게 반말로 바꿈',
    };
    try {
      const character = await api<Character>('/characters', {
        method: 'POST',
        body: JSON.stringify({ name, greeting: greetingOf(name), persona }),
      });
      const conversation = await api<Conversation>('/conversations', {
        method: 'POST',
        body: JSON.stringify({ characterId: character.id }),
      });
      router.replace(`/chat/${conversation.id}`);
    } catch (err) {
      setError(onError(err));
      setSubmitting(false);
    }
  }

  const isResult = step === STEP_COUNT - 1;
  const looks = LOOKS[gender];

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
          aria-valuemax={STEP_COUNT}
          aria-valuenow={step + 1}
        >
          <div className={styles.progressFill} style={{ width: `${((step + 1) / STEP_COUNT) * 100}%` }} />
        </div>
        <span className={styles.stepCount}>
          {step + 1}/{STEP_COUNT}
        </span>
      </header>

      <div className={styles.body} style={isResult ? { gap: 12 } : undefined}>
        {step === 0 && (
          <>
            <div className={styles.question}>
              <h1 className={styles.title}>어떤 사람을 만나고 싶나요?</h1>
              <p className={styles.caption}>고른 내용으로 캐릭터의 성격과 말투가 정해져요</p>
            </div>

            <div className={styles.group}>
              <span className={styles.groupLabel} id="gender-label">
                성별
              </span>
              <div className={styles.segmented} role="radiogroup" aria-labelledby="gender-label">
                {GENDERS.map((g) => (
                  <button
                    key={g}
                    type="button"
                    role="radio"
                    aria-checked={gender === g}
                    className={styles.segment}
                    onClick={() => changeGender(g)}
                  >
                    {g}
                  </button>
                ))}
              </div>
            </div>

            <div className={styles.group}>
              <label className={styles.groupLabel} htmlFor="age">
                나이
              </label>
              <div>
                <div className={styles.ageRow}>
                  <input
                    id="age"
                    className={styles.ageInput}
                    inputMode="numeric"
                    value={age}
                    aria-invalid={!ageValid}
                    aria-describedby="age-hint"
                    onChange={(e) => setAge(e.target.value.replace(/\D/g, '').slice(0, 2))}
                  />
                  세
                </div>
                <p id="age-hint" className={age && !ageValid ? styles.hintError : styles.hint}>
                  만 {MIN_AGE}세 이상 성인 캐릭터만 만들 수 있어요
                  {age && ageNumber > MAX_AGE && ` (최대 ${MAX_AGE}세)`}
                </p>
              </div>
            </div>

            <div className={styles.group}>
              <span className={styles.groupLabel}>관계</span>
              <Chips
                label="관계"
                options={[...RELATIONSHIPS, '직접 입력']}
                selected={relationship ? [relationship] : []}
                onToggle={toggleOne(relationship, setRelationship)}
              />
              {relationship === '직접 입력' && (
                <input
                  aria-label="관계 직접 입력"
                  placeholder="예) 같은 동네 이웃, 대학 동기"
                  maxLength={30}
                  value={customRelationship}
                  onChange={(e) => setCustomRelationship(e.target.value)}
                />
              )}
            </div>

            <div className={styles.group}>
              <label className={styles.groupLabel} htmlFor="job">
                직업 <span className={styles.optional}>(선택)</span>
              </label>
              <input
                id="job"
                placeholder="예) 대학원생, 바리스타"
                maxLength={30}
                value={job}
                onChange={(e) => setJob(e.target.value)}
              />
            </div>
          </>
        )}

        {step === 1 && (
          <>
            <h1 className={styles.title}>성격과 취미를 골라 주세요</h1>

            <div className={styles.group}>
              <div className={styles.labelRow}>
                <span className={styles.groupLabel}>성격</span>
                <span className={styles.count}>
                  {personality.length} / {MAX_PERSONALITY}
                </span>
              </div>
              <Chips
                label="성격"
                options={PERSONALITIES}
                selected={personality}
                onToggle={toggleMany(personality, setPersonality)}
                max={MAX_PERSONALITY}
                allowCustom
              />
            </div>

            <div className={styles.group}>
              <div className={styles.labelRow}>
                <span className={styles.groupLabel}>취미</span>
                <span className={styles.count}>
                  {hobbies.length} / {MAX_HOBBIES}
                </span>
              </div>
              <Chips
                label="취미"
                options={HOBBIES}
                selected={hobbies}
                onToggle={toggleMany(hobbies, setHobbies)}
                max={MAX_HOBBIES}
                allowCustom
              />
            </div>

            <div className={styles.group}>
              <label className={styles.groupLabel} htmlFor="extra">
                추가 설정 <span className={styles.optional}>(선택)</span>
              </label>
              <div>
                <textarea
                  id="extra"
                  className={styles.textarea}
                  style={{ resize: 'none', minHeight: 104 }}
                  placeholder="예) 고양이를 키우고, 아침잠이 많아요"
                  maxLength={MAX_EXTRA}
                  value={extra}
                  onChange={(e) => setExtra(e.target.value)}
                />
                <p className={styles.hint} style={{ textAlign: 'right' }}>
                  {extra.length} / {MAX_EXTRA}
                </p>
              </div>
            </div>
          </>
        )}

        {step === 2 && (
          <>
            <div className={styles.question}>
              <h1 className={styles.title}>외모를 정해 주세요</h1>
              <p className={styles.caption}>대화 속에서 캐릭터가 자신을 묘사할 때 쓰여요 · 모두 선택 사항</p>
            </div>

            <div className={styles.group}>
              <span className={styles.groupLabel}>헤어</span>
              <Chips label="헤어" options={looks.hair} selected={hair ? [hair] : []} onToggle={toggleOne(hair, setHair)} />
            </div>

            <div className={styles.group}>
              <span className={styles.groupLabel}>분위기</span>
              <Chips label="분위기" options={looks.vibe} selected={vibe ? [vibe] : []} onToggle={toggleOne(vibe, setVibe)} />
            </div>

            <div className={styles.group}>
              <label className={styles.groupLabel} htmlFor="appearance">
                외모 직접 묘사 <span className={styles.optional}>(선택)</span>
              </label>
              <input
                id="appearance"
                placeholder="예) 갈색 눈, 안경, 니트를 즐겨 입음"
                maxLength={100}
                value={appearance}
                onChange={(e) => setAppearance(e.target.value)}
              />
            </div>
          </>
        )}

        {isResult && (
          <>
            <div className={styles.avatarHero} aria-hidden="true">
              {name.slice(0, 1)}
            </div>
            <div className={styles.resultCard}>
              <div className={styles.nameRow}>
                <div>
                  <span className={styles.resultName}>{name}</span>
                  <span className={styles.resultMeta}>
                    {gender} · {ageNumber}세 · {relationshipText}
                  </span>
                </div>
                <button
                  type="button"
                  className={styles.rerollButton}
                  onClick={() => setName(pickName(gender, name))}
                >
                  <RefreshIcon size={14} />
                  다른 이름
                </button>
              </div>
              <div className={styles.badges}>
                {[...personality, ...hobbies].map((tag) => (
                  <span key={tag} className={styles.badge}>
                    {tag}
                  </span>
                ))}
              </div>
              <p className={styles.quote}>&ldquo;{greetingOf(name)}&rdquo;</p>
            </div>
            <p className={styles.caption}>
              이름은 설정에 맞춰 자동으로 지어져요 · 대화하며 친해지면 말을 놓기도 해요
            </p>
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
          style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8 }}
        >
          {step === 2 && <SparkleIcon size={18} />}
          {isResult ? (submitting ? '만드는 중…' : '대화 시작하기') : step === 2 ? '캐릭터 생성하기' : '다음'}
        </button>
      </div>
    </main>
  );
}
