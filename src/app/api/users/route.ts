import { NextResponse } from "next/server";
import { requireUser, hashPassword, AuthError } from "@/lib/auth";
import { query, queryOne } from "@/lib/db";
import { ROLES } from "@/lib/roles";

function listUsers() {
  return query(
    "SELECT id, username, name, role, created_at FROM users ORDER BY name"
  );
}

export async function GET() {
  try {
    const me = await requireUser();
    if (me.role !== "administrador") {
      return NextResponse.json({ error: "Apenas administradores" }, { status: 403 });
    }
    return NextResponse.json({ users: await listUsers() });
  } catch (e) {
    if (e instanceof AuthError) return NextResponse.json({ error: e.message }, { status: 401 });
    throw e;
  }
}

export async function POST(request: Request) {
  try {
    const me = await requireUser();
    if (me.role !== "administrador") {
      return NextResponse.json({ error: "Apenas administradores" }, { status: 403 });
    }
    const { username, name, role, password } = await request.json();
    if (!username?.trim() || !name?.trim() || !password) {
      return NextResponse.json({ error: "Informe usuário, nome e senha" }, { status: 400 });
    }
    if (String(password).length < 6) {
      return NextResponse.json({ error: "Senha deve ter pelo menos 6 caracteres" }, { status: 400 });
    }
    if (!ROLES.includes(role)) {
      return NextResponse.json({ error: "Perfil inválido" }, { status: 400 });
    }
    const exists = await queryOne("SELECT id FROM users WHERE lower(username) = lower($1)", [
      String(username).trim(),
    ]);
    if (exists) return NextResponse.json({ error: "Já existe usuário com esse nome" }, { status: 409 });
    await query("INSERT INTO users (username, name, role, password_hash) VALUES ($1,$2,$3,$4)", [
      String(username).trim().toLowerCase(),
      String(name).trim(),
      role,
      hashPassword(String(password)),
    ]);
    return NextResponse.json({ users: await listUsers() }, { status: 201 });
  } catch (e) {
    if (e instanceof AuthError) return NextResponse.json({ error: e.message }, { status: 401 });
    throw e;
  }
}
