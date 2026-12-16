import { handleUpload, type HandleUploadBody } from "@vercel/blob/client";
import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { getUser } from "@/lib/auth";
import { db, schema } from "@/lib/db";

const MAX_BYTES = 1024 * 1024 * 1024; // 1 GB

export async function POST(request: Request) {
  const body = (await request.json()) as HandleUploadBody;
  try {
    const json = await handleUpload({
      body,
      request,
      onBeforeGenerateToken: async (_pathname, clientPayload) => {
        const user = await getUser();
        if (!user) throw new Error("Не сте влезли.");
        const folderId = clientPayload ?? "";
        const [row] = await db
          .select({ userId: schema.businesses.userId })
          .from(schema.folders)
          .innerJoin(schema.businesses, eq(schema.folders.businessId, schema.businesses.id))
          .where(eq(schema.folders.id, folderId));
        if (!row || row.userId !== user.id) throw new Error("Няма достъп до папката.");
        return {
          allowedContentTypes: ["video/*"],
          maximumSizeInBytes: MAX_BYTES,
          addRandomSuffix: true,
        };
      },
    });
    return NextResponse.json(json);
  } catch (error) {
    return NextResponse.json({ error: (error as Error).message }, { status: 400 });
  }
}
