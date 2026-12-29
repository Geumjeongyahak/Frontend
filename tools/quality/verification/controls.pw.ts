import { test, expect } from "@playwright/test";
import { pixels, overflowPx, verifyReference, sha } from "./image-checks";
test.use({
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 1,
  locale: "ko-KR",
  timezoneId: "Asia/Seoul",
  serviceWorkers: "block",
  contextOptions: { reducedMotion: "reduce" },
});
test("isolated login image controls", async ({ page, context }) => {
  const site = "http://127.0.0.1:3000";
  await context.route("**/*", (r) =>
    new URL(r.request().url()).origin === site ? r.continue() : r.abort(),
  );
  await page.routeWebSocket("**/*", (socket) => socket.close());
  const button = page.getByRole("button", { name: "로그인", exact: true });
  async function normal() {
    await page.goto(site + "/login");
    await expect(button).toBeVisible();
    await page.evaluate(async () => {
      await document.fonts.ready;
    });
    await page.waitForLoadState("networkidle");
  }
  const capture = () => page.screenshot({ animations: "disabled", caret: "hide" });
  await normal();
  const baseline = await capture();
  const digest = sha(baseline);
  const start = await button.boundingBox();
  expect(await overflowPx(page)).toBe(0);
  for (const mutation of ["delete", "spacing", "overflow"]) {
    await test.step(mutation, async () => {
      if (mutation === "delete") await button.evaluate((el) => el.remove());
      if (mutation === "spacing")
        await button.evaluate((el) => {
          el.style.marginTop = "27px";
        });
      if (mutation === "overflow")
        await page.evaluate(() => {
          const extra = document.createElement("div");
          extra.style.cssText =
            "position:absolute;left:0;top:0;width:470px;height:8px;background:black";
          document.body.append(extra);
        });
      const candidate = await capture();
      const diff = await pixels(page, baseline, candidate);
      console.log(mutation, diff.changed, await overflowPx(page));
      expect(diff.changed).toBeGreaterThan(0);
      if (mutation === "delete") await expect(button).toHaveCount(0);
      if (mutation === "spacing") expect((await button.boundingBox())?.y).not.toBe(start?.y);
      if (mutation === "overflow") expect(await overflowPx(page)).toBeGreaterThan(0);
      expect(() => verifyReference(candidate, digest)).toThrow("Reference capture hash mismatch");
      await normal();
      const control = await capture();
      expect((await pixels(page, baseline, control)).changed).toBe(0);
      expect(await overflowPx(page)).toBe(0);
      verifyReference(control, digest);
    });
  }
});
