import "server-only";
import { getDb } from "@/db";
import { sql } from "drizzle-orm";
import { readFile, writeFile, rename } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import { join } from "node:path";

export interface AuthAccount {
  username: string;
  salt: string;
  passwordHash: string;
  mustChangePassword: boolean;
  sessionHash: string | null;
  sessions?: Record<string, number>;
  updatedAt: string;
  revision?: string;
}

// Never treat a database error as an empty account or use the shared runtime cache.
const localFile = join(process.cwd(), ".env.housing-account");
let memory: AuthAccount | null = null;
export async function readAccount(): Promise<AuthAccount | null> {
  if (process.env.NODE_ENV === "test") return memory;
  const db = getDb();
  if (db) {
    const result = await db.execute(sql`SELECT value FROM housing.runtime_kv
      WHERE namespace='auth' AND key='admin'`);
    return (result.rows[0]?.value as AuthAccount | undefined) ?? null;
  }
  if (process.env.NODE_ENV !== "development") return null;
  try {
    return JSON.parse(await readFile(localFile, "utf8"));
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return null;
    throw error;
  }
}

let pending = Promise.resolve();
export async function saveAccount(previous: AuthAccount | null, account: AuthAccount) {
  const next = { ...account, updatedAt: new Date().toISOString(), revision: randomUUID() };
  if (process.env.NODE_ENV === "test") { memory = next; return; }
  if (!previous) throw new Error("Account setup required");
  const db = getDb();
  if (db) {
    const result = await db.execute(sql`UPDATE housing.runtime_kv
      SET value=${JSON.stringify(next)}::jsonb, updated_at=now()
      WHERE namespace='auth' AND key='admin' AND value=${JSON.stringify(previous)}::jsonb
      RETURNING key`);
    if (!result.rows.length) throw new Error("Account changed concurrently");
    return;
  }
  if (process.env.NODE_ENV !== "development") throw new Error("Account storage unavailable");
  const write = pending.then(async () => {
    if ((await readAccount())?.revision !== previous.revision) throw new Error("Account changed concurrently");
    const temp = localFile + "." + next.revision;
    await writeFile(temp, JSON.stringify(next), { mode: 0o600, flag: "wx" });
    await rename(temp, localFile);
  });
  pending = write.catch(() => {});
  return write;
}
