import type { Metadata } from "next";
import { InteractionMotion } from "@/components/InteractionMotion";
import "./globals.css";

export const metadata: Metadata = {
  title: "SceneDraft · 互动故事编辑器",
  description: "创作、发布和试玩 AI 互动故事。",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="zh-CN">
      <body className="min-h-screen bg-[#f9f8f5] text-[#171614] antialiased selection:bg-[#c2410c]/15 selection:text-[#171614]">
        <InteractionMotion>{children}</InteractionMotion>
      </body>
    </html>
  );
}
