import { NextResponse } from "next/server";
import { requireUser, AuthError } from "@/lib/auth";
import { parseFile, applyImport } from "@/lib/importer";

// POST multipart/form-data { file } — ?apply=1 grava, sem apply só faz o preview
export async function POST(request: Request) {
  try {
    await requireUser();
    const url = new URL(request.url);
    const form = await request.formData();
    const file = form.get("file");
    if (!(file instanceof File)) {
      return NextResponse.json({ error: "Envie um arquivo CSV ou XLSX" }, { status: 400 });
    }
    const buffer = Buffer.from(await file.arrayBuffer());
    let preview;
    try {
      preview = await parseFile(buffer, file.name);
    } catch {
      return NextResponse.json({ error: "Não foi possível ler o arquivo. Verifique o formato." }, { status: 400 });
    }
    if (url.searchParams.get("apply") === "1") {
      const result = await applyImport(preview);
      return NextResponse.json({ preview, result });
    }
    return NextResponse.json({ preview });
  } catch (e) {
    if (e instanceof AuthError) return NextResponse.json({ error: e.message }, { status: 401 });
    throw e;
  }
}
