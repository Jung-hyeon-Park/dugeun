'use client';

import { useEffect, useState } from 'react';
import { api, Conversation, Memory } from '@/lib/api';
import { personaSummary, personaTags } from '@/lib/format';
import { object, subject } from '@/lib/korean';
import { useRequireAuth } from '@/lib/session';
import styles from '@/styles/app.module.css';
import profile from '@/styles/profile.module.css';
import { ConfirmDialog } from './ConfirmDialog';
import { TrashIcon, XCircleIcon, XIcon } from './icons';

type Pending = 'reset' | 'delete' | null;

/**
 * 캐릭터 프로필 — 친밀도, 성격·취미, 기억하는 것(삭제 가능), 대화 기록 초기화, 캐릭터 삭제.
 * 기억은 대화하면서 AI 서버가 자동으로 쌓는다 (VOYAGE_API_KEY 가 없으면 쌓이지 않음).
 */
export function CharacterProfile({
  conversation,
  onReset,
  onDeleted,
}: {
  conversation: Conversation;
  onReset: () => void;
  onDeleted: () => void;
}) {
  const { onError } = useRequireAuth();
  const { character, intimacy } = conversation;
  const [memories, setMemories] = useState<Memory[] | null>(null);
  const [managing, setManaging] = useState(false);
  const [pending, setPending] = useState<Pending>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    api<Memory[]>(`/characters/${character.id}/memories`)
      .then(setMemories)
      .catch((err) => setError(onError(err)));
  }, [character.id, onError]);

  async function forget(memoryId: string) {
    try {
      await api(`/characters/${character.id}/memories/${memoryId}`, { method: 'DELETE' });
      setMemories((list) => list?.filter((m) => m.id !== memoryId) ?? null);
    } catch (err) {
      setError(onError(err));
    }
  }

  async function confirm() {
    setBusy(true);
    setError('');
    try {
      if (pending === 'reset') {
        await api(`/conversations/${conversation.id}/messages`, { method: 'DELETE' });
        setPending(null);
        onReset();
      } else if (pending === 'delete') {
        await api(`/characters/${character.id}`, { method: 'DELETE' });
        onDeleted();
      }
    } catch (err) {
      setError(onError(err));
      setPending(null);
    } finally {
      setBusy(false);
    }
  }

  const tags = personaTags(character.persona);
  const looks = [character.persona.hair, character.persona.vibe].filter(Boolean) as string[];
  const percentToNext = Math.round((1 - intimacy.progress) * 100);

  return (
    <div className={profile.profile}>
      <div className={profile.hero} aria-hidden="true">
        {character.name.slice(0, 1)}
      </div>

      <div>
        <h2 className={profile.name}>
          {character.name}
          <span className={profile.summary}>{personaSummary(character.persona)}</span>
        </h2>
        <div className={styles.level} style={{ marginTop: 10 }}>
          <span className={styles.levelLabel}>Lv.{intimacy.level}</span>
          <div
            className={styles.levelTrack}
            role="progressbar"
            aria-label="친밀도"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(intimacy.progress * 100)}
          >
            <div className={styles.levelFill} style={{ width: `${intimacy.progress * 100}%` }} />
          </div>
          <span className={styles.small}>
            {intimacy.progress >= 1 ? '최고 레벨' : `다음 레벨까지 ${percentToNext}%`}
          </span>
        </div>
        {character.persona.job && (
          <p className={styles.muted} style={{ margin: '8px 0 0' }}>
            {character.persona.job}
          </p>
        )}
      </div>

      {tags.length > 0 && (
        <div>
          <h3 className={profile.sectionTitle}>성격 · 취미</h3>
          <div className={styles.badges}>
            {tags.map((tag) => (
              <span key={tag} className={styles.badge}>
                {tag}
              </span>
            ))}
          </div>
        </div>
      )}

      {(looks.length > 0 || character.persona.appearance) && (
        <div>
          <h3 className={profile.sectionTitle}>외모</h3>
          <div className={styles.badges}>
            {looks.map((tag) => (
              <span key={tag} className={styles.badge}>
                {tag}
              </span>
            ))}
          </div>
          {character.persona.appearance && (
            <p className={styles.muted} style={{ margin: '6px 0 0' }}>
              {character.persona.appearance}
            </p>
          )}
        </div>
      )}

      <section className={profile.memoryBox} aria-labelledby="memory-title">
        <div className={profile.memoryHead}>
          <h3 id="memory-title" className={profile.sectionTitle}>
            {subject(character.name)} 기억하는 것
          </h3>
          {!!memories?.length && (
            <button type="button" className={profile.textButton} onClick={() => setManaging(!managing)}>
              {managing ? '완료' : '관리'}
            </button>
          )}
        </div>
        {memories && memories.length === 0 && (
          <p className={styles.small} style={{ margin: '6px 0 0' }}>
            아직 기억한 게 없어요. 대화를 나누면 {subject(character.name)} 나에 대해 기억해요.
          </p>
        )}
        {!!memories?.length && (
          <ul className={profile.memories}>
            {memories.map((m) => (
              <li key={m.id} className={profile.memory}>
                <span>{m.content}</span>
                {managing && (
                  <button
                    type="button"
                    className={profile.forget}
                    aria-label={`잊게 하기: ${m.content}`}
                    onClick={() => forget(m.id)}
                  >
                    <XIcon size={16} />
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      {error && (
        <p className={styles.error} role="alert">
          {error}
        </p>
      )}

      <div className={profile.actions}>
        <button type="button" className={styles.menuItem} onClick={() => setPending('reset')}>
          <TrashIcon size={18} />
          대화 기록 초기화
        </button>
        <button type="button" className={styles.menuItemDanger} onClick={() => setPending('delete')}>
          <XCircleIcon size={18} />
          캐릭터 삭제
        </button>
      </div>

      <ConfirmDialog
        open={pending === 'reset'}
        title="대화 기록을 초기화할까요?"
        description={`주고받은 메시지가 모두 지워지고 친밀도도 처음으로 돌아가요. ${subject(character.name)} 기억하는 것은 남아 있어요.`}
        confirmText="초기화"
        busy={busy}
        onConfirm={confirm}
        onCancel={() => setPending(null)}
      />
      <ConfirmDialog
        open={pending === 'delete'}
        title={`${object(character.name)} 삭제할까요?`}
        description="대화 기록과 기억까지 모두 사라지고 되돌릴 수 없어요."
        confirmText="삭제"
        busy={busy}
        onConfirm={confirm}
        onCancel={() => setPending(null)}
      />
    </div>
  );
}
