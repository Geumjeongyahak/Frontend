import { test, expect } from "@playwright/test";

const site = "http://127.0.0.1:3000";
const api = "http://127.0.0.1:18080";
test.use({ serviceWorkers: "block", locale: "ko-KR", timezoneId: "Asia/Seoul" });

const details = {
  R10: "/info/events/:id",
  R22: "/requests/class/:id/proposals",
  R44: "/staff/board/:id",
  R30: "/staff/archive/document-forms/:id",
  R33: "/staff/archive/exam-materials/:id",
  R36: "/staff/archive/handover-documents/:id",
  R60: "/staff/finance-management/:id",
};
const lists = {
  R32: "document-forms",
  R35: "exam-materials",
  R38: "handover-documents",
};

test.beforeEach(async ({ page, context }) => {
  await context.route("**/*", (route) =>
    [site, api].includes(new URL(route.request().url()).origin) ? route.continue() : route.abort(),
  );
  await page.routeWebSocket("**/*", (socket) => socket.close());
});
for (const value of ["0", "abc"]) {
  for (const [id, pattern] of Object.entries(details)) {
    test(id + "-invalid-id " + value, async ({ page }) => {
      const mutations: string[] = [];
      page.on("request", (req) => {
        if (new URL(req.url()).origin === api && !["GET", "HEAD", "OPTIONS"].includes(req.method()))
          mutations.push(req.method() + " " + new URL(req.url()).pathname);
      });
      await page.goto(site + pattern.replace(":id", value));
      await expect(page.getByRole("heading", { name: "404", exact: true })).toBeVisible();
      expect(mutations).toEqual([]);
    });
  }
  for (const [id, folder] of Object.entries(lists)) {
    test(id + "-invalid-page " + value, async ({ page }) => {
      const url = site + "/staff/archive/" + folder;
      await page.goto(url + "?page=" + value + "&q=discard");
      await expect(page).toHaveURL(url);
    });
  }
}
