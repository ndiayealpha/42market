const LINK_ID = "order-alert-favicon";
const ICON_URL = "/icon.png";

let badged: Promise<string | null> | null = null;
/** Bumped on every call: a slow "on" must not add the dot back after a later "off". */
let generation = 0;

/** The app icon with a red dot in its corner, as a data URL (null if the browser can't draw it). */
function badgedIcon(): Promise<string | null> {
  badged ??= new Promise((resolve) => {
    const image = new Image();
    image.onload = () => {
      const size = 64;
      const canvas = document.createElement("canvas");
      canvas.width = size;
      canvas.height = size;
      const context = canvas.getContext("2d");
      if (!context) return resolve(null);
      context.drawImage(image, 0, 0, size, size);
      context.beginPath();
      context.arc(size - 16, 16, 15, 0, Math.PI * 2);
      context.fillStyle = "#d92d20";
      context.fill();
      context.lineWidth = 4;
      context.strokeStyle = "#ffffff";
      context.stroke();
      resolve(canvas.toDataURL("image/png"));
    };
    image.onerror = () => resolve(null);
    image.src = ICON_URL;
  });
  return badged;
}

/** Shows (or removes) a red dot on the tab's icon. The page's own icon links are left untouched. */
export async function setFaviconBadge(on: boolean): Promise<void> {
  const call = ++generation;
  document.getElementById(LINK_ID)?.remove();
  if (!on) return;
  const href = await badgedIcon();
  if (!href || call !== generation) return;
  document.getElementById(LINK_ID)?.remove();
  const link = document.createElement("link");
  link.id = LINK_ID;
  link.rel = "icon";
  link.type = "image/png";
  link.href = href;
  document.head.appendChild(link);
}
