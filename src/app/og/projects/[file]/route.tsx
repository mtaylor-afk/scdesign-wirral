import fs from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import { ImageResponse } from "next/og";
import { publishedProjects, getProject } from "@/lib/projects";
import { projectShareCard } from "@/lib/seo";

/**
 * Per-case-study share card (Dec 2026 review B5): the picture Facebook,
 * WhatsApp and LinkedIn show when a project link is posted.
 *
 * Written by the static export as /og/projects/<slug>.jpg — a real .jpg file, so
 * Cloudflare serves Content-Type image/jpeg (see og-image.png/route.tsx for why
 * the extension matters). JPEG rather than PNG keeps photo cards small enough
 * for WhatsApp's preview limit.
 *
 * Honest labelling travels with the picture: a design visualisation or a
 * drawing has its label baked into the card, because social previews drop the
 * site's own on-image tags.
 *
 * The cover is read from public/ relative to process.cwd(), which is the repo
 * root for `npm run build` (local and Cloudflare). If it cannot be read, the
 * build fails (the last good deploy stays live) rather than shipping blank cards.
 */
export const dynamic = "force-static";
export const dynamicParams = false;

export function generateStaticParams() {
  return publishedProjects.map((p) => ({ file: `${p.slug}.jpg` }));
}

const W = 1200;
const H = 630;

async function coverDataUri(src: string, drawing: boolean): Promise<string> {
  // No try/catch on purpose: an unreadable cover fails the build, so the last
  // good deploy stays live instead of every card silently going blank.
  const buf = await fs.readFile(path.join(process.cwd(), "public", src.replace(/^\//, "")));
  const out = await sharp(buf)
    .resize(W, H, drawing ? { fit: "contain", background: "#ffffff" } : { fit: "cover" })
    .flatten({ background: "#ffffff" })
    .jpeg({ quality: 85 })
    .toBuffer();
  return `data:image/jpeg;base64,${out.toString("base64")}`;
}

export async function GET(_req: Request, ctx: { params: Promise<{ file: string }> }) {
  const { file } = await ctx.params;
  const project = getProject(file.replace(/\.jpg$/, ""));
  if (!project) return new Response("Not found", { status: 404 });

  const kind = project.cover?.kind;
  const label = projectShareCard(project).label;
  const img = project.cover ? await coverDataUri(project.cover.src, kind === "drawing") : null;

  const png = await new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          position: "relative",
          background: "#f6f0eb",
          fontFamily: "sans-serif",
        }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element -- next/og renders a plain img */}
        {img && <img src={img} alt="" width={W} height={H} style={{ position: "absolute", top: 0, left: 0 }} />}
        {label && (
          <div
            style={{
              position: "absolute",
              top: 32,
              left: 32,
              display: "flex",
              padding: "10px 20px",
              borderRadius: 999,
              background: "rgba(33,30,27,0.82)",
              color: "#ffffff",
              fontSize: 26,
              fontWeight: 700,
              letterSpacing: 1,
              textTransform: "uppercase",
            }}
          >
            {label}
          </div>
        )}
        <div
          style={{
            position: "absolute",
            left: 0,
            right: 0,
            bottom: 0,
            display: "flex",
            flexDirection: "column",
            padding: "90px 40px 30px",
            background: "linear-gradient(to top, rgba(20,18,16,0.88), rgba(20,18,16,0))",
            color: "#ffffff",
          }}
        >
          <div style={{ display: "flex", fontSize: 46, fontWeight: 700, lineHeight: 1.15 }}>
            {project.title}
          </div>
          <div style={{ display: "flex", marginTop: 10, fontSize: 26, color: "#f1e6dc" }}>
            {`${project.town} · SC Design Wirral`}
          </div>
        </div>
      </div>
    ),
    { width: W, height: H }
  ).arrayBuffer();

  const jpg = await sharp(Buffer.from(png)).jpeg({ quality: 82, mozjpeg: true }).toBuffer();
  return new Response(new Uint8Array(jpg), {
    headers: { "Content-Type": "image/jpeg", "Cache-Control": "public, max-age=86400" },
  });
}
