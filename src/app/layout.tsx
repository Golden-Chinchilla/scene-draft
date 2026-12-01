import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "SceneDraft · Agentic 互动作品编辑器",
  description: "面向 AI 互动叙事作品的全栈 Agentic 编辑器、结构化校验引擎与移动端玩家运行时",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="zh-CN" className="dark">
      <body className="min-h-screen bg-[#0a0b10] text-zinc-100 antialiased selection:bg-violet-500/30 selection:text-violet-100">
        {children}
      </body>
    </html>
  );
}
