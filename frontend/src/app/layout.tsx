import type { Metadata } from 'next';
import { Inter, Noto_Sans_KR } from 'next/font/google';
import './globals.css';

const inter = Inter({ subsets: ['latin'], variable: '--font-inter' });
// 한글 글꼴은 용량이 커서 미리 불러오지 않음
const notoSansKr = Noto_Sans_KR({
  weight: ['400', '500', '600', '700'],
  variable: '--font-noto-kr',
  preload: false,
});

export const metadata: Metadata = {
  title: '두근',
  description: '나만을 기다리는 사람과 오늘의 이야기를 나눠보세요',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ko" className={`${inter.variable} ${notoSansKr.variable}`}>
      <body>{children}</body>
    </html>
  );
}
