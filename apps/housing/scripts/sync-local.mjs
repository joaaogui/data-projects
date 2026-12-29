import { Buffer } from "node:buffer";
// Run from apps/housing: node scripts/sync-local.mjs user@host
// Only the active snapshot and gallery leave the runner. No database credentials.
import { spawn } from "node:child_process";
import { createInterface } from "node:readline";
import { mkdir, readFile, writeFile, rename, mkdtemp, symlink, readlink, rm } from "node:fs/promises";
import { gunzipSync } from "node:zlib";
import { basename, join } from "node:path";

const SENTINEL = "__HOUSING_SYNC__:";
const host = process.argv[2];
if (!host || !/^[a-z0-9][a-z0-9_.-]*@[a-z0-9][a-z0-9.-]*$/i.test(host)) {
  throw Error("Expected user@host");
}
const root = ".next/cache/housing-data";
await mkdir(root, {recursive:true, mode:0o700});
const current = join(root,"current");
const previousHash = await readFile(join(current,"hash"),"utf8").catch(() => "");
let previousDir = await readlink(current).catch(() => "");
const ssh = spawn("ssh", [
  "-T",
  "-o", "BatchMode=yes",
  "-o", "ServerAliveInterval=30",
  "-o", "ServerAliveCountMax=3",
  "-o", "ConnectTimeout=10",
  host,
  "cd housing-scraper && node --input-type=module -",
], {stdio:["pipe","pipe","inherit"]});
ssh.on("exit", code => { process.exitCode = code ?? 1; });
for (const sig of ["SIGINT", "SIGTERM"]) {
  process.on(sig, () => { ssh.kill(); });
}
ssh.stdin.end(`
import {Pool} from "@neondatabase/serverless";
import {readDatabaseUrl} from "./scripts/app-env.mjs";
import {setTimeout as delay} from "node:timers/promises";
const SENTINEL = ${JSON.stringify(SENTINEL)};
let last = ${JSON.stringify(previousHash)};
while (true) {
  const db = new Pool({connectionString:readDatabaseUrl()});
  db.on("error", () => {});
  try {
    const {rows:[head]} = await db.query("SELECT s.id, s.content_hash FROM housing.snapshot_pointer p JOIN housing.snapshots s ON s.id=p.snapshot_id WHERE p.id='active'");
    if (!head) { console.log(SENTINEL + "empty"); }
    else if (head.content_hash !== last) {
      const {rows:[s]} = await db.query("SELECT payload_gzip,galleries_gzip FROM housing.snapshots WHERE id=$1",[head.id]);
      console.log(SENTINEL + JSON.stringify([head.content_hash,s.payload_gzip.toString("base64"),s.galleries_gzip?.toString("base64")]));
      last = head.content_hash;
    } else console.log(SENTINEL + "unchanged");
  } catch { console.error("Snapshot unavailable. Retrying in five minutes."); }
  finally { await db.end(); }
  await delay(300000);
}
`);
try {
  for await (const rawLine of createInterface({input:ssh.stdout})) {
    if (!rawLine.startsWith(SENTINEL)) continue;
    const line = rawLine.slice(SENTINEL.length);
    if (line === "unchanged") { console.log("Snapshot current"); continue; }
    if (line === "empty") { console.log("No active snapshot published yet"); continue; }
    const [hash, data, images] = JSON.parse(line);
    const payload = gunzipSync(Buffer.from(data,"base64"));
    const galleries = images ? gunzipSync(Buffer.from(images,"base64")) : Buffer.from("{}");
    const parsed = JSON.parse(payload);
    const photos = JSON.parse(galleries);
    if (!Array.isArray(parsed.properties) || !parsed.properties.length || !Date.parse(parsed.updatedAt)
        || !photos || typeof photos !== "object" || Array.isArray(photos)) throw Error("Invalid snapshot");
    const dir = await mkdtemp(join(root,"version-"));
    const pointer = join(root,"pending-"+process.pid);
    try {
      await writeFile(join(dir,"snapshot.json"),payload);
      await writeFile(join(dir,"photos.json"),galleries);
      await writeFile(join(dir,"hash"),hash);
      const old = await readlink(current).catch(() => "");
      await symlink(basename(dir),pointer);
      await rename(pointer,current);
      // Defer deleting the prior version by one cycle so concurrent readers finish cleanly.
      if (previousDir && previousDir !== old && /^version-[a-zA-Z0-9]+$/.test(previousDir)) {
        await rm(join(root,previousDir),{recursive:true,force:true});
      }
      previousDir = old;
    } catch (err) {
      await rm(pointer,{force:true}).catch(() => {});
      await rm(dir,{recursive:true,force:true}).catch(() => {});
      throw err;
    }
    console.log("Updated", parsed.updatedAt, parsed.properties.length);
  }
} finally { ssh.kill(); }
