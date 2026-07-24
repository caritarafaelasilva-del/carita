import { NextResponse } from "next/server";
import { queryOne } from "@/lib/db";
import { createSession, verifyPassword, SESSION_COOKIE } from "@/lib/auth";

export async function POST(request: Request) {
  const { username, password } = await request.json().catch(() => ({}));
  if (!username || !password) {
    return NextResponse.json({ error: "Informe usuário e senha" }, { status: 400 });
  }
  const user = await queryOne<{
    id: number;
    username: string;
    name: string;
    role: string;
    password_hash: string;
  }>("SELECT id, username, name, role, password_hash FROM users WHERE lower(username) = lower($1)", [
    String(username).trim(),
  ]);

  if (!user || !verifyPassword(String(password), user.password_hash)) {
    return NextResponse.json({ error: "Usuário ou senha inválidos" }, { status: 401 });
  }

  const token = await createSession(user.id);
  const res = NextResponse.json({
    user: { id: user.id, username: user.username, name: user.name, role: user.role },
  });
  res.cookies.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  });
  return res;
}
