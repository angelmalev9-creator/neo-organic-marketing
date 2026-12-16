import { and, eq } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { designPostVisual, nextVisualToDesign } from "@/lib/plan";
import type { PosterSpec } from "@/lib/design/style";
import { errorText, ownedFromRequest } from "../_auth";

export const maxDuration = 300;

/** Designs one visual: the given post's (again = a new one), or the next one the plan is missing. */
export async function POST(request: Request) {
  const r = await ownedFromRequest(request);
  if ("error" in r) return r.error;
  const postId = typeof r.body.postId === "string" ? r.body.postId : "";
  try {
    let id = postId;
    let opts = {};
    if (postId) {
      const [post] = await db
        .select()
        .from(schema.planPosts)
        .where(and(eq(schema.planPosts.id, postId), eq(schema.planPosts.businessId, r.business.id)));
      if (!post) return Response.json({ error: "Няма такава публикация." }, { status: 404 });
      const spec = (post.design as { spec?: PosterSpec } | null)?.spec;
      opts = { variant: post.visualAttempts, avoid: spec?.layout ?? "" };
    } else {
      id = (await nextVisualToDesign(r.business.id)) ?? "";
    }
    const done = id ? !!(await designPostVisual(id, opts)) : false;
    return Response.json({ ok: true, done, next: !!(await nextVisualToDesign(r.business.id)) });
  } catch (e) {
    return Response.json({ error: errorText(e), next: !!(await nextVisualToDesign(r.business.id).catch(() => null)) }, { status: 500 });
  }
}
