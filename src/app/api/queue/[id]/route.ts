import { NextResponse } from "next/server";
import { requireUser, AuthError } from "@/lib/auth";
import { query } from "@/lib/db";

export async function DELETE(_request: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    await requireUser();
    const { id } = await ctx.params;
    await query("DELETE FROM queue WHERE id = $1", [Number(id)]);
    return NextResponse.json({ ok: true });
  } catch (e) {
    if (e instanceof AuthError) return NextResponse.json({ error: e.message }, { status: 401 });
    throw e;
  }
}
