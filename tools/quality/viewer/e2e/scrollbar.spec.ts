import { test, expect } from "@playwright/test";
// Browser traffic for these tests is restricted to the local fixture server.
test.beforeEach(async ({ context }) => {
  await context.route("**/*", (route) => {
    const url = new URL(route.request().url());
    return ["127.0.0.1", "localhost", "[::1]"].includes(url.hostname)
      ? route.continue()
      : route.abort("blockedbyclient");
  });
});
test.use({ launchOptions: { ignoreDefaultArgs: ["--hide-scrollbars"] } });
test("transparent hit area expands native scrollbar and mouse dragging is direct", async ({
  page,
}) => {
  await page.goto("/?demo=1");
  await page.getByRole("button", { name: "최근 100개", exact: true }).click();
  const scroll = page.locator(".v1-chart-scroll");
  await scroll.scrollIntoViewIfNeeded();
  const g = await scroll.evaluate((el) => {
    const r = el.getBoundingClientRect(),
      css = getComputedStyle(el, "::-webkit-scrollbar"),
      thumb = getComputedStyle(el, "::-webkit-scrollbar-thumb");
    return {
      x: r.left,
      y: r.top,
      w: r.width,
      h: r.height,
      clientH: el.clientHeight,
      clientW: el.clientWidth,
      scrollW: el.scrollWidth,
      left: el.scrollLeft,
      bar: css.height,
      thumbColor: thumb.backgroundColor,
      topBorder: thumb.borderTopWidth,
      bottomBorder: thumb.borderBottomWidth,
    };
  });
  expect(g.bar).toBe("16px");
  expect(g.thumbColor).toBe("rgb(98, 113, 126)");
  expect(g.topBorder).toBe("4px");
  expect(g.bottomBorder).toBe("4px");
  // Drag inside the extra transparent top margin, rather than on the painted 8px thumb.
  const thumbWidth = (g.clientW * g.clientW) / g.scrollW;
  const startX = g.x + g.clientW - thumbWidth / 2,
    startY = g.y + g.clientH + 2;
  await page.mouse.move(startX, startY);
  await page.mouse.down();
  await page.mouse.move(startX - 160, startY, { steps: 8 });
  await page.mouse.up();
  await expect
    .poll(async () => await scroll.evaluate((el) => el.scrollLeft))
    .toBeLessThan(g.left - 500);
  const chart = page.locator(".v1-chart");
  await expect
    .poll(async () => Number(await chart.locator(".v1-graph-trace").getAttribute("width")))
    .toBe(
      await chart.evaluate((el) => (el instanceof SVGSVGElement ? el.viewBox.baseVal.width : -1)),
    );
  await page.screenshot({ path: "test-results/history-scrollbar-drag.png" });
});
