import { ImageResponse } from "next/og";
import { site } from "@/lib/site";

export const alt = `${site.name}: an online pet memorial`;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OgImage() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", background: "#f6f3ec", padding: 72 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 16, fontSize: 32, color: "#1c1b18" }}>
          <div style={{ width: 40, height: 52, borderRadius: 12, background: "#f3e7cf", border: "3px solid #1c1b18", display: "flex", alignItems: "center", justifyContent: "center" }}>
            <div style={{ width: 16, height: 16, borderRadius: 16, background: "#b9842f" }} />
          </div>
          {site.name}
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
          <div style={{ fontSize: 68, lineHeight: 1.05, color: "#1c1b18", maxWidth: 900 }}>An online pet memorial where their story keeps growing</div>
          <div style={{ fontSize: 30, color: "#66625a" }}>A memorial video, a storybook and a garden friends can visit</div>
        </div>
        <div style={{ display: "flex", gap: 12 }}>
          {["#e8a0a8", "#f2c66d", "#c9a7e0", "#a9bba5", "#f2c66d", "#e8a0a8"].map((c, i) => (
            <div key={i} style={{ width: 28, height: 28, borderRadius: 28, background: c }} />
          ))}
        </div>
      </div>
    ),
    size,
  );
}
