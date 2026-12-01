import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "SceneDraft · Agentic 互动作品编辑器",
  description: "面向 AI 互动叙事作品的结构化 Agentic 编辑器与移动端玩家运行时",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="zh-CN">
      <body className="min-h-screen bg-[#f9f8f5] text-[#171614] antialiased selection:bg-[#c2410c]/15 selection:text-[#171614]">
        {children}
      </body>
    </html>
  );
}
