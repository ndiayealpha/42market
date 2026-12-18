import { readFile } from "node:fs/promises";
import { join } from "node:path";

import { ImageResponse } from "next/og";

import { APP_DESCRIPTION, APP_NAME } from "@/src/lib/app-identity";

/** The default share picture (WhatsApp, Facebook, LinkedIn…) for every page that sets none of its own. */
export const alt = `${APP_NAME} — ${APP_DESCRIPTION}`;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function OpenGraphImage() {
  const logo = await readFile(join(process.cwd(), "public/logo.svg"));
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "center", gap: 56, padding: 96, background: "#fff8f6", color: "#210d0b" }}>
        <img src={`data:image/svg+xml;base64,${logo.toString("base64")}`} alt="" height={120} />
        <div style={{ fontSize: 64, fontWeight: 800, lineHeight: 1.1, maxWidth: 950 }}>Vos épiceries du monde, à retirer gratuitement en boutique</div>
      </div>
    ),
    size
  );
}
