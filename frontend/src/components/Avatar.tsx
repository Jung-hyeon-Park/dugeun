import styles from '@/styles/app.module.css';

/** 캐릭터·사용자 아바타. 이미지가 없으면 이름 첫 글자 */
export function Avatar({ name, src, size = 52 }: { name: string; src?: string | null; size?: number }) {
  return (
    <div
      className={styles.avatar}
      style={{ width: size, height: size, fontSize: Math.round(size * 0.32) }}
      aria-hidden="true"
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {src ? <img src={src} alt="" /> : name.slice(0, 1)}
    </div>
  );
}
