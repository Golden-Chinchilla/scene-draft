import Link from "next/link";
import { desc, eq } from "drizzle-orm";
import { ArrowUpRight, BookOpen, ChevronDown } from "lucide-react";
import { db, ensureDbReady } from "@/db";
import { workOwners, works, workVersions } from "@/db/schema";
import { DEFAULT_WORK_ID } from "@/db/seed-data";
import { CreateWorkButton } from "@/components/home/CreateWorkButton";
import { DeleteWorkButton } from "@/components/home/DeleteWorkButton";
import { hashWorkOwner, readWorkOwnerToken } from "@/lib/work-owner";
import { displayVersionLabel } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  await ensureDbReady();
  const allWorks = await db.select().from(works).orderBy(desc(works.updatedAt));
  const allVersions = await db
    .select({ id: workVersions.id, workId: workVersions.workId, label: workVersions.label })
    .from(workVersions)
    .orderBy(desc(workVersions.versionNumber));

  const ownerToken = await readWorkOwnerToken();
  const owned = ownerToken
    ? await db.select({ workId: workOwners.workId }).from(workOwners)
        .where(eq(workOwners.tokenHash, await hashWorkOwner(ownerToken)))
    : [];
  const ownedIds = new Set(owned.map(({ workId }) => workId));

  return (
    <div className="min-h-screen bg-[#f9f8f5] text-[#171614]">
      {/* Top Navigation */}
      <header className="border-b border-[#e5e2da] bg-white">
        <div className="mx-auto flex h-14 max-w-5xl items-center justify-between gap-2 px-4 sm:px-6">
          <span className="text-sm font-semibold tracking-[-0.02em] text-[#171614]">
            SceneDraft
          </span>

          <div className="flex items-center gap-2 sm:gap-5">
            <Link href="/mechanisms" className="rounded-sm text-xs font-medium text-[#5c5952] hover:text-[#c2410c] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#c2410c]">
              核心机制
            </Link>
            <Link href="/submission" className="rounded-sm text-xs font-medium text-[#5c5952] hover:text-[#c2410c] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#c2410c]">
              项目交付
            </Link>
            <CreateWorkButton />
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-6 py-12">
        {/* Page Header */}
        <section className="mb-8 border-b border-[#e5e2da] pb-6">
          <h1 className="text-2xl font-semibold tracking-[-0.02em] text-[#171614]">
            我的作品
          </h1>
        </section>

        {/* Works List */}
        <section className="space-y-6">
          {allWorks.map((work) => {
            const versions = allVersions.filter((v) => v.workId === work.id);
            return (
              <article
                key={work.id}
                className="overflow-hidden rounded-lg border border-[#e5e2da] bg-white"
              >
                {/* Work Header */}
                <div className="flex flex-col justify-between gap-4 p-6 sm:flex-row sm:items-center">
                  <div className="flex items-start gap-4">
                    {work.id === DEFAULT_WORK_ID ? (
                      <img
                        src="/assets/avatar-linxiaoman.jpg"
                        alt=""
                        className="h-12 w-12 shrink-0 rounded-lg border border-[#e5e2da] object-cover"
                      />
                    ) : (
                      <span aria-hidden="true" className="grid h-12 w-12 shrink-0 place-items-center rounded-lg border border-[#e5e2da] bg-[#f9f8f5] text-[#5c5952]">
                        <BookOpen size={18} />
                      </span>
                    )}
                    <div className="min-w-0">
                      <h2 className="text-base font-semibold tracking-[-0.01em] text-[#171614]">
                        {work.title}
                      </h2>
                      <p className="mt-1 max-w-xl text-xs leading-relaxed text-[#5c5952]">
                        {work.description}
                      </p>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-2">
                    <Link
                      href={`/editor/${work.id}`}
                      className="inline-flex items-center rounded-md border border-[#e5e2da] bg-white px-3.5 py-2 text-xs font-medium text-[#171614] transition-colors duration-150 hover:border-[#d1cdc3] hover:bg-[#f2f0eb]"
                    >
                      编辑作品
                    </Link>
                    {work.latestVersionId && (
                      <Link
                        href={`/play/${work.latestVersionId}`}
                        className="inline-flex items-center rounded-md bg-[#c2410c] px-3.5 py-2 text-xs font-medium text-white transition-colors duration-150 hover:bg-[#9a3412]"
                      >
                        开始试玩
                      </Link>
                    )}
                    {work.id !== DEFAULT_WORK_ID && ownedIds.has(work.id) && (
                      <DeleteWorkButton workId={work.id} title={work.title} />
                    )}
                  </div>
                </div>

                {/* Version List */}
                {versions.length > 0 && (
                  <details className="group/history border-t border-[#e5e2da]">
                    <summary className="flex cursor-pointer list-none items-center gap-2 bg-[#f9f8f5] px-6 py-2.5 text-xs font-medium text-[#5c5952] [&::-webkit-details-marker]:hidden">
                      <ChevronDown aria-hidden="true" className="h-3.5 w-3.5 transition-transform group-open/history:rotate-180" />
                      发布历史
                    </summary>
                    <div className="divide-y divide-[#e5e2da]">
                      {versions.map((ver) => (
                        <Link
                          key={ver.id}
                          href={`/play/${ver.id}`}
                          className="group flex flex-col justify-between gap-2 px-6 py-3.5 transition-colors duration-150 hover:bg-[#f9f8f5] sm:flex-row sm:items-center"
                        >
                          <div className="min-w-0">
                            <div className="text-[13px] font-medium text-[#171614]">
                              {displayVersionLabel(ver.label)}
                            </div>
                          </div>
                          <span className="inline-flex shrink-0 items-center gap-1 text-xs font-medium text-[#5c5952] transition-colors duration-150 group-hover:text-[#c2410c]">
                            <span>试玩</span>
                            <ArrowUpRight className="h-3.5 w-3.5" />
                          </span>
                        </Link>
                      ))}
                    </div>
                  </details>
                )}
              </article>
            );
          })}
        </section>
      </main>
    </div>
  );
}
