import { Buffer } from "node:buffer";
// Run from apps/housing: node scripts/sync-local.mjs user@host
// Only the active snapshot and gallery leave the runner. No database credentials.
import { spawn } from "node:child_process";
import { createInterface } from "node:readline";
import { mkdir, readFile, writeFile, rename, mkdtemp, symlink, readlink, rm } from "node:fs/promises";
import { gunzipSync } from "node:zlib";
import { join } from "node:path";

const host = process.argv[2];
if (!host || !/^[a-z0-9][a-z0-9_.-]*@[a-z0-9][a-z0-9.-]*$/i.test(host)) {
  throw Error("Expected user@host");
}
const root = ".next/cache/housing-data";
await mkdir(root, {recursive:true, mode:0o700});
const current = join(root,"current");
const previousHash = await readFile(join(current,"hash"),"utf8").catch(() => "");
const ssh = spawn("ssh", ["-T","-o","ServerAliveInterval=30","-o","ConnectTimeout=10",host,
  "cd housing-scraper && node --input-type=module -"], {stdio:["pipe","pipe","inherit"]});
ssh.on("exit", code => { process.exitCode = code ?? 1; });
process.on("SIGINT", () => ssh.kill());
ssh.stdin.end(`
import {Pool} from "@neondatabase/serverless";
import {readDatabaseUrl} from "./scripts/app-env.mjs";
import {setTimeout as delay} from "node:timers/promises";
let last = ${JSON.stringify(previousHash)};
while (true) {
  const db = new Pool({connectionString:readDatabaseUrl()});
  db.on("error", () => {});
  try {
    const {rows:[head]} = await db.query("SELECT s.id, s.content_hash FROM housing.snapshot_pointer p JOIN housing.snapshots s ON s.id=p.snapshot_id WHERE p.id='active'");
    if (head.content_hash !== last) {
      const {rows:[s]} = await db.query("SELECT payload_gzip,galleries_gzip FROM housing.snapshots WHERE id=$1",[head.id]);
      console.log(JSON.stringify([head.content_hash,s.payload_gzip.toString("base64"),s.galleries_gzip?.toString("base64")]));
      last = head.content_hash;
    } else console.log("unchanged");
  } catch { console.error("Snapshot unavailable. Retrying in five minutes."); }
  finally { await db.end(); }
  await delay(300000);
}
`);
try {
  for await (const line of createInterface({input:ssh.stdout})) {
    if (line === "unchanged") { console.log("Snapshot current"); continue; }
    const [hash, data, images] = JSON.parse(line);
    const payload = gunzipSync(Buffer.from(data,"base64"));
    const galleries = images ? gunzipSync(Buffer.from(images,"base64")) : Buffer.from("{}");
    const parsed = JSON.parse(payload);
    const photos = JSON.parse(galleries);
    if (!Array.isArray(parsed.properties) || !parsed.properties.length || !Date.parse(parsed.updatedAt)
        || !photos || typeof photos !== "object" || Array.isArray(photos)) throw Error("Invalid snapshot");
    const dir = await mkdtemp(join(root,"version-"));
    await writeFile(join(dir,"snapshot.json"),payload);
    await writeFile(join(dir,"photos.json"),galleries);
    await writeFile(join(dir,"hash"),hash);
    const old = await readlink(current).catch(() => "");
    const pointer = join(root,"pending-"+process.pid);
    await symlink(dir.split("/").pop(),pointer);
    await rename(pointer,current);
    if (/^version-[a-zA-Z0-9]+$/.test(old)) await rm(join(root,old),{recursive:true,force:true});
    console.log("Updated", parsed.updatedAt, parsed.properties.length);
  }
} finally { ssh.kill(); }
