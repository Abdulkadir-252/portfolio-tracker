import { NextResponse } from "next/server";

import { createSession, hashPassword } from "@/lib/auth.ts";
import { prisma } from "@/lib/db.ts";
import { firstError, registerSchema } from "@/lib/validation.ts";

export async function POST(request: Request) {
  const parsed = registerSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: firstError(parsed.error) }, { status: 400 });

  const { email, name, password } = parsed.data;
  if (await prisma.user.findUnique({ where: { email } })) {
    return NextResponse.json({ error: "An account with this email already exists" }, { status: 409 });
  }

  const user = await prisma.user.create({
    data: { email, name, passwordHash: await hashPassword(password) },
  });
  await createSession(user.id);
  return NextResponse.json({ id: user.id, name: user.name }, { status: 201 });
}
