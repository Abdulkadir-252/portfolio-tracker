import { NextResponse } from "next/server";

import { createSession, verifyPassword } from "@/lib/auth.ts";
import { prisma } from "@/lib/db.ts";
import { credentialsSchema } from "@/lib/validation.ts";

const invalid = () => NextResponse.json({ error: "Wrong email or password" }, { status: 401 });

export async function POST(request: Request) {
  const parsed = credentialsSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return invalid();

  const user = await prisma.user.findUnique({ where: { email: parsed.data.email } });
  // Same message whether the email or the password is wrong, so accounts can't be enumerated.
  if (!user || !(await verifyPassword(parsed.data.password, user.passwordHash))) return invalid();

  await createSession(user.id);
  return NextResponse.json({ id: user.id, name: user.name });
}
