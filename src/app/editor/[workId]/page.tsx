import { notFound } from "next/navigation";
import { eq } from "drizzle-orm";
import { db, ensureDbReady } from "@/db";
import { works } from "@/db/schema";
import { resolveLlmConfig } from "@/lib/llm/client";
import { EditorStudio } from "@/components/editor/EditorStudio";

export const dynamic = "force-dynamic";

export default async function EditorWorkPage({
  params,
}: {
  params: Promise<{ workId: string }>;
}) {
  await ensureDbReady();
  const { workId } = await params;

  const [work] = await db.select().from(works).where(eq(works.id, workId)).limit(1);
  if (!work) {
    notFound();
  }

  const llmConfig = resolveLlmConfig();

  return (
    <EditorStudio
      workId={work.id}
      serverLlmConfigured={llmConfig.configured}
      serverLlmModel={llmConfig.model}
    />
  );
}
