import { and, eq } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { designPostVisual, mayDraw, nextVisualToDesign } from "@/lib/plan";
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
      await mayDraw(post.id);
      const spec = (post.design as { spec?: PosterSpec } | null)?.spec;
      opts = { variant: post.visualAttempts, avoid: spec?.layout ?? "" };
      // A new Reel starts from a new script, new scenes and a new voice.
      if (r.body.again === true && post.format === "video") {
        const { video: _old, ...rest } = (post.design ?? {}) as Record<string, unknown>;
        void _old;
        await db.update(schema.planPosts).set({ design: rest }).where(eq(schema.planPosts.id, post.id));
      }
    } else {
      id = (await nextVisualToDesign(r.business.id)) ?? "";
    }
    const result = id ? await designPostVisual(id, opts) : null;
    const stage = result && "stage" in result ? result.stage : result ? "done" : "";
    return Response.json({ ok: true, done: !!result, stage, next: !!(await nextVisualToDesign(r.business.id)) });
  } catch (e) {
    return Response.json({ error: errorText(e), next: !!(await nextVisualToDesign(r.business.id).catch(() => null)) }, { status: 500 });
  }
}
