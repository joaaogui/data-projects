// Run locally from apps/housing. Production setup requires an explicit --database.
import { randomBytes, scryptSync } from "node:crypto";
import { writeFile } from "node:fs/promises";
import { neon } from "@neondatabase/serverless";
import { createInterface } from "node:readline/promises";
import { Writable } from "node:stream";

if (!process.stdin.isTTY) throw Error("Run in an interactive terminal");
const database = process.argv.includes("--database");
const url = process.env.DATABASE_URL || process.env.POSTGRES_URL;
if (database && !url) throw Error("Set DATABASE_URL or POSTGRES_URL first");
const rl = createInterface({input:process.stdin, terminal:true,
  output:new Writable({write(_chunk, _encoding, done) { done(); }})});
const ask = async label => { process.stdout.write(label); const value = await rl.question(""); console.log(); return value; };
let password;
try {
  password = await ask("New admin password (12+ characters): ");
  if (password.trim().length < 12 || password.length > 500 || password !== await ask("Confirm password: ")) {
    throw Error("Passwords must match and contain 12–500 characters");
  }
} finally { rl.close(); }
const salt = randomBytes(16).toString("base64url");
const account = JSON.stringify({username:"admin", salt,
  passwordHash:scryptSync(password,salt,64).toString("base64url"),
  mustChangePassword:false, sessionHash:null, sessions:{}, updatedAt:new Date().toISOString()});
if (database) {
  const db = neon(url);
  const rows = await db.query("INSERT INTO housing.runtime_kv(namespace,key,value) VALUES ('auth','admin',$1::jsonb) ON CONFLICT(namespace,key) DO UPDATE SET value=excluded.value, updated_at=now() WHERE housing.runtime_kv.value->>'mustChangePassword'='true' RETURNING key",[account]);
  if (!rows.length) throw Error("An administrator is already configured");
} else {
  await writeFile(".env.housing-account",account,{mode:0o600,flag:"wx"});
}
console.log("Admin configured for " + (database ? "database" : "local development"));
