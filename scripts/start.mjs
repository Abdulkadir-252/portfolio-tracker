// Production start for hosts like Render: prepare the database, refresh the demo account, then run the server.
import { execFileSync, spawn } from "node:child_process";
import { cpSync, existsSync } from "node:fs";
import { prepareDatabaseUrl } from "./db-url.mjs";

const env = { ...process.env, DATABASE_URL: prepareDatabaseUrl(process.env.DATABASE_URL) };
const run = (cmd, args) => execFileSync(cmd, args, { stdio: "inherit", env, shell: process.platform === "win32" });

run("npx", ["prisma", "db", "push", "--skip-generate"]);
run("node", ["prisma/seed.ts"]);

// The standalone server needs the static files next to it.
if (existsSync(".next/static")) cpSync(".next/static", ".next/standalone/.next/static", { recursive: true });
if (existsSync("public")) cpSync("public", ".next/standalone/public", { recursive: true });

const server = spawn("node", [".next/standalone/server.js"], { stdio: "inherit", env: { ...env, HOSTNAME: "0.0.0.0" } });
for (const sig of ["SIGTERM", "SIGINT"]) process.on(sig, () => server.kill(sig));
server.on("exit", (code) => process.exit(code ?? 0));
