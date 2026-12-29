import { test, expect, type Browser, type Page } from "@playwright/test";
import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const site = "http://127.0.0.1:3001";
const api = "http://127.0.0.1:18081";
const proxy = "http://127.0.0.1:18082";
const output = path.resolve(".quality-results/verification-public", process.env.PUBLIC_RUN_ID!);
const reference = process.env.PUBLIC_REFERENCE_RUN;
if (reference && !/^[a-f0-9]{40}-\d{13}-[a-f0-9]{8}$/.test(reference)) {
  throw new Error("Invalid reference run ID");
}
const cases = [
  { id: "login", url: "/login", final: "/login", ready: "input[type=password]:visible" },
  { id: "register", url: "/register", final: "/register", ready: "input[type=email]:visible" },
  {
    id: "password-request",
    url: "/auth/password-reset",
    final: "/auth/password-reset",
    ready: "#password-reset-email",
  },
  {
    id: "password-confirm",
    url: "/auth/reset-password?email=test%40example.test&code=123456",
    final: "/auth/reset-password?email=test%40example.test&code=123456",
    ready: "input[type=password]:visible",
  },
  {
    id: "email-verification",
    url: "/auth/email-verification",
    final: "/auth/email-verification",
    ready: "text=메일함을 확인해 주세요",
  },
  {
    id: "admin-login-redirect",
    url: "/admin/login",
    final: "/login?returnTo=%2Fadmin",
    ready: "input[type=password]:visible",
  },
  { id: "info-redirect", url: "/info", final: "/info/history", ready: "text=합성 자료" },
];
const viewports = [
  { width: 390, height: 844 },
  { width: 768, height: 1024 },
  { width: 769, height: 1024 },
  { width: 1440, height: 960 },
];
const sha = (data: Buffer) => createHash("sha256").update(data).digest("hex");
const median = (values: number[]) =>
  [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)];

async function pixels(page: Page, a: Buffer, b: Buffer) {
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

async function visit(page: Page, url: string, final: string, ready: string) {
  await page.goto(site + url, { waitUntil: "load" });
  await expect(page).toHaveURL(site + final);
  await expect(page.locator(ready).first()).toBeVisible({ timeout: 15000 });
  await page.evaluate(async () => {
    await document.fonts.ready;
  });
  await page.waitForLoadState("networkidle");
  return page.evaluate(() => {
    const nav = performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming;
    const resources = performance.getEntriesByType("resource") as PerformanceResourceTiming[];
    const scripts = resources.filter(
      (entry) => entry.initiatorType === "script" || /\.js(?:\?|$)/.test(entry.name),
    );
    return {
      loadMs: nav.loadEventEnd || null,
      requests: resources.length + 1,
      transferBytes: [nav, ...resources].reduce((sum, entry) => sum + entry.transferSize, 0),
      jsEncodedBytes: scripts.reduce((sum, entry) => sum + entry.encodedBodySize, 0),
      overflowPx: Math.max(
        0,
        document.documentElement.scrollWidth - document.documentElement.clientWidth,
      ),
    };
  });
}

async function collect(
  browser: Browser,
  viewport: { width: number; height: number },
  item: (typeof cases)[number],
) {
  type Sample = Awaited<ReturnType<typeof visit>>;
  const cold: Sample[] = [];
  const warm: Sample[] = [];
  const screenshots: Buffer[] = [];
  const errors: string[] = [];
  let pending:
    | {
        dir: string;
        diff: { changed: number; total: number; ratio: number };
        comparison: { changed: number; total: number; ratio: number; referenceSha: string } | null;
        captureSha: string;
        repeatSha: string;
      }
    | undefined;
  for (let i = 0; i < 3; i++) {
    const context = await browser.newContext({
      viewport,
      locale: "ko-KR",
      timezoneId: "Asia/Seoul",
      deviceScaleFactor: 1,
      reducedMotion: "reduce",
      serviceWorkers: "block",
      proxy: { server: proxy },
    });
    const page = await context.newPage();
    page.on("request", (request) => {
      const url = new URL(request.url());
      if (["http:", "https:"].includes(url.protocol) && ![site, api].includes(url.origin))
        errors.push("external request");
    });
    page.on("response", (response) => {
      if (response.status() >= 400) errors.push("HTTP " + response.status());
    });
    page.on("requestfailed", (request) => {
      // Next may cancel speculative prefetches during a navigation or context shutdown.
      if (
        request.headers()["next-router-prefetch"] === "1" &&
        request.failure()?.errorText === "net::ERR_ABORTED"
      )
        return;
      const url = new URL(request.url());
      errors.push(`request failed ${url.origin}${url.pathname} ${request.failure()?.errorText}`);
    });
    await page.addInitScript(() => {
      const NativeDate = Date;
      const fixed = NativeDate.parse("2025-01-15T03:00:00Z");
      Date = new Proxy(NativeDate, {
        construct(target, args) {
          return Reflect.construct(target, args.length ? args : [fixed]);
        },
        apply() {
          return new NativeDate(fixed).toString();
        },
        get(target, property, receiver) {
          return property === "now" ? () => fixed : Reflect.get(target, property, receiver);
        },
      });
    });
    await page.addInitScript(() => performance.setResourceTimingBufferSize(5000));
    cold.push(await visit(page, item.url, item.final, item.ready));
    if (i < 2) screenshots.push(await page.screenshot({ animations: "disabled", caret: "hide" }));
    await page.goto("about:blank");
    warm.push(await visit(page, item.url, item.final, item.ready));
    if (i === 1) {
      const diff = await pixels(page, screenshots[0], screenshots[1]);
      const slug = item.id + "-" + viewport.width;
      const dir = path.join(output, slug);
      fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(path.join(dir, "capture.png"), screenshots[0]);
      fs.writeFileSync(path.join(dir, "repeat.png"), screenshots[1]);
      fs.writeFileSync(path.join(dir, "repeat-diff.png"), Buffer.from(diff.png, "base64"));
      let comparison: {
        changed: number;
        total: number;
        ratio: number;
        referenceSha: string;
      } | null = null;
      if (reference) {
        const previous = path.resolve(
          ".quality-results/verification-public",
          reference,
          slug,
          "capture.png",
        );
        if (!fs.existsSync(previous)) throw new Error("Reference capture is missing: " + slug);
        const metadata = JSON.parse(
          fs.readFileSync(path.join(path.dirname(previous), "metrics.json"), "utf8"),
        );
        if (
          metadata.browser !== browser.version() ||
          metadata.viewport?.width !== viewport.width ||
          metadata.viewport?.height !== viewport.height ||
          metadata.route !== item.url ||
          metadata.locale !== "ko-KR" ||
          metadata.timezone !== "Asia/Seoul" ||
          metadata.clock !== "2025-01-15T03:00:00Z"
        ) {
          throw new Error("Reference environment does not match");
        }
        const base = fs.readFileSync(previous);
        const result = await pixels(page, base, screenshots[0]);
        fs.writeFileSync(path.join(dir, "reference-diff.png"), Buffer.from(result.png, "base64"));
        comparison = {
          changed: result.changed,
          total: result.total,
          ratio: result.changed / result.total,
          referenceSha: sha(base),
        };
      }
      // The third sample is collected below before writing the report.
      pending = {
        dir,
        diff: { changed: diff.changed, total: diff.total, ratio: diff.changed / diff.total },
        comparison,
        captureSha: sha(screenshots[0]),
        repeatSha: sha(screenshots[1]),
      };
    }
    await context.close();
  }
  expect(errors).toEqual([]);
  expect(pending).toBeDefined();
  const record = pending!;
  const summarize = (samples: Sample[]) => ({
    samples,
    median: Object.fromEntries(
      Object.keys(samples[0]).map((key) => {
        const values = samples.map((sample) => sample[key as keyof Sample]);
        return [key, values.every((v) => v !== null) ? median(values as number[]) : null];
      }),
    ),
  });
  fs.writeFileSync(
    path.join(record.dir, "metrics.json"),
    JSON.stringify(
      {
        run: process.env.PUBLIC_RUN_ID,
        revision: process.env.PUBLIC_RUN_ID!.slice(0, 40),
        browser: browser.version(),
        viewport,
        route: item.url,
        final: item.final,
        locale: "ko-KR",
        timezone: "Asia/Seoul",
        clock: "2025-01-15T03:00:00Z",
        captureSha: record.captureSha,
        repeatSha: record.repeatSha,
        repeatDiff: record.diff,
        referenceRun: reference ?? null,
        comparison: record.comparison,
        cold: summarize(cold),
        warm: summarize(warm),
      },
      null,
      2,
    ),
  );
}

for (const item of cases) {
  for (const viewport of viewports) {
    test(item.id + " at " + viewport.width, async ({ browser }) => {
      await collect(browser, viewport, item);
    });
  }
}
