import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Dugeun',
  description: 'AI 연인과의 대화',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ko">
      <body>{children}</body>
    </html>
  );
}
