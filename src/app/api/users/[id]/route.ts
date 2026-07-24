import { NextResponse } from "next/server";
import { requireUser, hashPassword, verifyPassword, AuthError } from "@/lib/auth";
import { query, queryOne } from "@/lib/db";
import { ROLES } from "@/lib/roles";

// PATCH { name?, role?, password?, current_password? }
// - administrador: altera qualquer usuário (mas não pode tirar o próprio perfil de admin)
// - demais perfis: só a própria senha, informando a senha atual
export async function PATCH(request: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const me = await requireUser();
    const { id } = await ctx.params;
    const targetId = Number(id);
    const body = await request.json();
    const isAdmin = me.role === "administrador";
    const isSelf = targetId === me.id;

    const target = await queryOne<{ id: number; role: string; password_hash: string }>(
      "SELECT id, role, password_hash FROM users WHERE id = $1",
      [targetId]
    );
    if (!target) return NextResponse.json({ error: "Usuário não encontrado" }, { status: 404 });

    if (!isAdmin) {
      if (!isSelf || body.name !== undefined || body.role !== undefined) {
        return NextResponse.json({ error: "Sem permissão" }, { status: 403 });
      }
      if (!body.password) return NextResponse.json({ error: "Informe a nova senha" }, { status: 400 });
      if (!body.current_password || !verifyPassword(String(body.current_password), target.password_hash)) {
        return NextResponse.json({ error: "Senha atual incorreta" }, { status: 403 });
      }
    }

    if (body.role !== undefined) {
      if (!ROLES.includes(body.role)) {
        return NextResponse.json({ error: "Perfil inválido" }, { status: 400 });
      }
      if (isSelf && body.role !== "administrador") {
        return NextResponse.json(
          { error: "Você não pode remover seu próprio perfil de administrador" },
          { status: 400 }
        );
      }
    }
    if (body.password !== undefined && String(body.password).length < 6) {
      return NextResponse.json({ error: "Senha deve ter pelo menos 6 caracteres" }, { status: 400 });
    }

    const sets: string[] = [];
    const values: unknown[] = [];
    const push = (col: string, v: unknown) => {
      values.push(v);
      sets.push(`${col} = $${values.length}`);
    };
    if (body.name !== undefined && String(body.name).trim()) push("name", String(body.name).trim());
    if (body.role !== undefined) push("role", body.role);
    if (body.password) push("password_hash", hashPassword(String(body.password)));
    if (sets.length === 0) return NextResponse.json({ error: "Nada para atualizar" }, { status: 400 });

    values.push(targetId);
    await query(`UPDATE users SET ${sets.join(", ")} WHERE id = $${values.length}`, values);

    // Troca de senha invalida as outras sessões do usuário (mantém a atual de quem fez)
    if (body.password) {
      await query("DELETE FROM sessions WHERE user_id = $1 AND user_id <> $2", [targetId, me.id]);
    }
    return NextResponse.json({ ok: true });
  } catch (e) {
    if (e instanceof AuthError) return NextResponse.json({ error: e.message }, { status: 401 });
    throw e;
  }
}

export async function DELETE(_request: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const me = await requireUser();
    if (me.role !== "administrador") {
      return NextResponse.json({ error: "Apenas administradores" }, { status: 403 });
    }
    const { id } = await ctx.params;
    const targetId = Number(id);
    if (targetId === me.id) {
      return NextResponse.json({ error: "Você não pode excluir seu próprio usuário" }, { status: 400 });
    }
    await query("DELETE FROM users WHERE id = $1", [targetId]);
    return NextResponse.json({ ok: true });
  } catch (e) {
    if (e instanceof AuthError) return NextResponse.json({ error: e.message }, { status: 401 });
    throw e;
  }
}
