import { notFound } from "next/navigation";
import { eq } from "drizzle-orm";
import { db, ensureDbReady } from "@/db";
import { works } from "@/db/schema";
import { EditorStudio } from "@/components/editor/EditorStudio";

export const dynamic = "force-dynamic";

export default async function EditorWorkPage({
  params,
  searchParams,
}: {
  params: Promise<{ workId: string }>;
  searchParams: Promise<{ review?: string | string[] }>;
}) {
  await ensureDbReady();
  const { workId } = await params;

  const [work] = await db.select().from(works).where(eq(works.id, workId)).limit(1);
  if (!work) {
    notFound();
  }

  const reviewMode = (await searchParams).review === "1";

  return (
    <EditorStudio
      reviewMode={reviewMode}
      workId={work.id}
    />
  );
}
