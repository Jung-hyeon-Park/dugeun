import { redirect } from 'next/navigation';

// 예전 주소 — 홈은 /chats 로 옮겼다
export default function CharactersPage() {
  redirect('/chats');
}
