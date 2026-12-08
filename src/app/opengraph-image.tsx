import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { brandAssets, brandCopy, siteConfig } from "@/config/site";

export const alt = `${siteConfig.name} — ${siteConfig.tagline}`;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function OpengraphImage() {
  const mark = await readFile(join(process.cwd(), "public", brandAssets.mark.cream));
  const markSrc = `data:image/png;base64,${mark.toString("base64")}`;
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          background: "#0F3473",
          padding: 72,
          color: "#FFFFFF",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 22 }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={markSrc} width={96} height={84} alt="" />
          <div style={{ fontSize: 26, fontWeight: 700, letterSpacing: -0.5, textTransform: "uppercase" }}>{siteConfig.name}</div>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
          <div style={{ display: "flex", flexDirection: "column", fontSize: 72, fontWeight: 600, lineHeight: 1.05, letterSpacing: -2, maxWidth: 1050 }}>
            <span>{brandCopy.headline[0]}</span>
            <span style={{ color: "#F8E6A0" }}>{brandCopy.headline[1]}</span>
          </div>
          <div style={{ fontSize: 28, color: "rgba(255,255,255,0.7)" }}>{siteConfig.tagline}</div>
        </div>
      </div>
    ),
    size,
  );
}
