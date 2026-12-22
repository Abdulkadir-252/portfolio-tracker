// Turns the DATABASE_URL a host gives us into one Prisma can use for schema changes.
// DATABASE_URL can be Neon's default (pooled) link, so the same link can be shared with another app:
// - the pooled "-pooler" host is swapped for the direct one, which schema changes need;
// - channel_binding, which Prisma's driver doesn't accept, is dropped;
// - unless the link names a schema, the tracker keeps its tables in its own "portfolio" schema,
//   so it never touches another app's tables in the same database.
export function prepareDatabaseUrl(raw) {
  const found = String(raw ?? "").match(/postgres(?:ql)?:\/\/[^\s'"`]+/)?.[0];
  if (!found) throw new Error("DATABASE_URL must contain a PostgreSQL link that starts with postgresql:// (in Neon: Connect, then copy the connection string).");
  const url = new URL(found);
  if (url.hostname.includes("-pooler.")) {
    url.hostname = url.hostname.replace("-pooler.", ".");
    url.searchParams.delete("pgbouncer"); // a direct connection is not behind PgBouncer
  }
  url.searchParams.delete("channel_binding");
  if (!url.searchParams.has("schema")) url.searchParams.set("schema", "portfolio");
  return url.toString();
}
