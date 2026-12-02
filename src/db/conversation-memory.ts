import { and, asc, desc, eq, gt, lt, or, sql } from "drizzle-orm";
import { db } from "./index";
import { sessionMemories, sessionMessages } from "./schema";
import {
  recallTerms,
  RECENT_MESSAGE_LIMIT,
  selectRecentMessages,
  SUMMARY_BATCH,
} from "@/lib/engine/conversation-memory";
import type { SessionMessageRecord } from "@/lib/engine/runtime";

type MessageCursor = Pick<SessionMessageRecord, "createdAt" | "id">;

function asMessage(row: typeof sessionMessages.$inferSelect): SessionMessageRecord {
  return { ...row, sender: row.sender as SessionMessageRecord["sender"] };
}

export async function loadConversationMemory(sessionId: string, input: string) {
  const inSession = eq(sessionMessages.sessionId, sessionId);
  const [recentRows, [stored]] = await Promise.all([
    db.select().from(sessionMessages).where(inSession)
      .orderBy(desc(sessionMessages.createdAt), desc(sessionMessages.id)).limit(RECENT_MESSAGE_LIMIT),
    db.select().from(sessionMemories).where(eq(sessionMemories.sessionId, sessionId)).limit(1),
  ]);

  const history = selectRecentMessages(recentRows.map(asMessage).reverse());
  const boundary: MessageCursor | undefined = history[0];
  if (!boundary) return { history, stored, expired: [], recalled: [] };

  const olderThanRecent = and(inSession, or(
    lt(sessionMessages.createdAt, boundary.createdAt),
    and(eq(sessionMessages.createdAt, boundary.createdAt), lt(sessionMessages.id, boundary.id))
  ));
  const terms = recallTerms(input);
  // Rank by matched terms across the session, then fetch a bounded number of original records.
  const score = sql<number>`(${sql.join(terms.map((term) =>
    sql`(CASE WHEN instr(lower(${sessionMessages.content}), ${term}) > 0 THEN ${Math.min(term.length, 12)} ELSE 0 END)`
  ), sql` + `)})`;
  const [expired, recalled] = await Promise.all([
    db.select().from(sessionMessages).where(and(olderThanRecent, stored && or(
      gt(sessionMessages.createdAt, stored.lastMessageAt),
      and(eq(sessionMessages.createdAt, stored.lastMessageAt), gt(sessionMessages.id, stored.lastMessageId))
    ))).orderBy(asc(sessionMessages.createdAt), asc(sessionMessages.id)).limit(SUMMARY_BATCH),
    terms.length > 0
      ? db.select().from(sessionMessages).where(and(olderThanRecent, sql`${score} > 0`))
          .orderBy(desc(score), desc(sessionMessages.createdAt), desc(sessionMessages.id)).limit(4)
      : [],
  ]);
  return { history, stored, expired: expired.map(asMessage), recalled: recalled.map(asMessage) };
}
