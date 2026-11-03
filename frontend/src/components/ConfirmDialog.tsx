'use client';

import { useEffect, useRef } from 'react';
import styles from '@/styles/app.module.css';

/** 되돌릴 수 없는 작업(삭제·초기화) 전에 묻는 다이얼로그 */
export function ConfirmDialog({
  open,
  title,
  description,
  confirmText,
  busy,
  onConfirm,
  onCancel,
}: {
  open: boolean;
  title: string;
  description: string;
  confirmText: string;
  busy?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog ref={ref} className={styles.dialog} onCancel={onCancel} aria-labelledby="confirm-title">
      <h2 id="confirm-title" className={styles.dialogTitle}>
        {title}
      </h2>
      <p className={styles.muted} style={{ margin: 0 }}>
        {description}
      </p>
      <div className={styles.dialogActions}>
        <button type="button" className={styles.outlineButton} onClick={onCancel} disabled={busy}>
          취소
        </button>
        <button type="button" className={styles.dangerButton} onClick={onConfirm} disabled={busy}>
          {busy ? '처리 중…' : confirmText}
        </button>
      </div>
    </dialog>
  );
}
