import type { Page } from "@playwright/test";
import { createHash } from "node:crypto";
export const sha = (data: Buffer) => createHash("sha256").update(data).digest("hex");
export function verifyReference(data: Buffer, expected: string) {
  if (sha(data) !== expected) throw new Error("Reference capture hash mismatch");
}
export function overflowPx(page: Page) {
  return page.evaluate(() =>
    Math.max(0, document.documentElement.scrollWidth - document.documentElement.clientWidth),
  );
}
export async function pixels(page: Page, a: Buffer, b: Buffer) {
  return page.evaluate(
    async ([left, right]) => {
      async function decode(value: string) {
        const bytes = Uint8Array.from(atob(value), (c) => c.charCodeAt(0));
        return createImageBitmap(new Blob([bytes], { type: "image/png" }));
      }
      const [first, second] = await Promise.all([decode(left), decode(right)]);
      if (first.width !== second.width || first.height !== second.height)
        throw new Error("Image size mismatch");
      const canvas = document.createElement("canvas");
      canvas.width = first.width;
      canvas.height = first.height;
      const ctx = canvas.getContext("2d")!;
      ctx.drawImage(first, 0, 0);
      const x = ctx.getImageData(0, 0, canvas.width, canvas.height);
      ctx.drawImage(second, 0, 0);
      const y = ctx.getImageData(0, 0, canvas.width, canvas.height);
      let changed = 0;
      for (let i = 0; i < x.data.length; i += 4) {
        const different = [0, 1, 2, 3].some((offset) => x.data[i + offset] !== y.data[i + offset]);
        if (different) changed++;
        x.data[i] = different ? 255 : 235;
        x.data[i + 1] = different ? 0 : 235;
        x.data[i + 2] = different ? 0 : 235;
        x.data[i + 3] = 255;
      }
      ctx.putImageData(x, 0, 0);
      first.close();
      second.close();
      return {
        changed,
        total: canvas.width * canvas.height,
        png: canvas.toDataURL("image/png").split(",")[1],
      };
    },
    [a.toString("base64"), b.toString("base64")],
  );
}
