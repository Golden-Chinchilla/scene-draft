import { cookies } from "next/headers";

export const WORK_OWNER_COOKIE = "scenedraft_creator";

export async function readWorkOwnerToken() {
  const token = (await cookies()).get(WORK_OWNER_COOKIE)?.value;
  return token && /^[a-f0-9-]{36}$/.test(token) ? token : undefined;
}

export async function hashWorkOwner(token: string) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token));
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
}
