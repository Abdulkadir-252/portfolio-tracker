import assert from "node:assert/strict";
import { test } from "node:test";
import { prepareDatabaseUrl } from "./db-url.mjs";

test("Neon's pooled link becomes a direct link in the portfolio schema", () => {
  const out = new URL(prepareDatabaseUrl("postgresql://u:p@ep-x-123-pooler.eu-central-1.aws.neon.tech/neondb?sslmode=require&channel_binding=require"));
  assert.equal(out.hostname, "ep-x-123.eu-central-1.aws.neon.tech");
  assert.equal(out.searchParams.get("sslmode"), "require");
  assert.equal(out.searchParams.get("channel_binding"), null);
  assert.equal(out.searchParams.get("schema"), "portfolio");
});

test("a link pasted with quotes or a psql prefix still works, and a named schema is kept", () => {
  const out = new URL(prepareDatabaseUrl(`psql 'postgresql://u:p@db.example.com/app?schema=custom'`));
  assert.equal(out.hostname, "db.example.com");
  assert.equal(out.searchParams.get("schema"), "custom");
});

test("anything that isn't a Postgres link is refused with a clear message", () => {
  assert.throws(() => prepareDatabaseUrl("hunter2"), /postgresql:\/\//);
  assert.throws(() => prepareDatabaseUrl(undefined), /postgresql:\/\//);
});
