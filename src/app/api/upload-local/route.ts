// Development-only fallback when no Vercel Blob store is configured.
import { NextResponse } from "next/server";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { getUser } from "@/lib/auth";

export async function POST(request: Request) {
  if (process.env.NODE_ENV === "production" && process.env.ALLOW_LOCAL_UPLOADS !== "1")
    return NextResponse.json({ error: "disabled" }, { status: 404 });
  if (!(await getUser())) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const form = await request.formData();
  const file = form.get("file");
  if (!(file instanceof File)) return NextResponse.json({ error: "no file" }, { status: 400 });
  const dir = path.join(process.cwd(), "public", "uploads");
  await mkdir(dir, { recursive: true });
  const name = `${randomUUID()}-${file.name.replace(/[^\w.\-]+/g, "_")}`;
  await writeFile(path.join(dir, name), Buffer.from(await file.arrayBuffer()));
  const origin = new URL(request.url).origin;
  return NextResponse.json({ url: `${origin}/uploads/${name}`, pathname: `uploads/${name}`, contentType: file.type, size: file.size });
}
