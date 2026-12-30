import { test, expect } from "@playwright/test";
import { prepareJournal } from "../browser/journal-fixture";
test.use({ serviceWorkers: "block", locale: "ko-KR", timezoneId: "Asia/Seoul" });
test("B04 home location denial, retry and journal prompt", async ({ page, context }) => {
  const lessonDate = "2099-06-29";
  const { email, password, initial, path } = await prepareJournal(lessonDate, "2099-06-30", false);
  const site = "http://127.0.0.1:3000",
    api = "http://127.0.0.1:18080";
  const writes: string[] = [];
  let checkedIn = false;
  const present = {
    ...initial,
    teacherAttendanceStatus: "PRESENT",
    teacherAttendance: { ...initial.teacherAttendance, status: "PRESENT", isCheckedOut: false },
  };
  const headers = {
    "Access-Control-Allow-Origin": site,
    "Access-Control-Allow-Credentials": "true",
  };
  await context.route("**/*", async (route) => {
    const req = route.request(),
      url = new URL(req.url());
    if (![site, api].includes(url.origin)) return route.abort();
    if (url.origin === api && url.pathname.startsWith("/api/v1/daily-schedules/")) {
      if (req.method() === "PATCH" || req.method() === "POST") {
        writes.push(url.pathname);
        expect(url.pathname).toBe("/api/v1/" + path + "/teacher-attendance");
        expect(req.postDataJSON()).toEqual({ status: "PRESENT", latitude: 35, longitude: 129 });
        checkedIn = true;
        return route.fulfill({ status: 200, json: present, headers });
      }
      if (checkedIn && req.method() === "GET" && url.pathname.endsWith("/detail"))
        return route.fulfill({ status: 200, json: present, headers });
    }
    return route.continue();
  });
  await page.routeWebSocket("**/*", (socket) => socket.close());
  await page.clock.setFixedTime(new Date(lessonDate + "T19:45:00+09:00"));
  await page.goto(site + "/login");
  const form = page.getByRole("form", { name: "로그인 폼" });
  await form.getByLabel("이메일", { exact: true }).fill(email);
  await form.getByLabel("비밀번호", { exact: true }).fill(password);
  await form.getByRole("button", { name: "로그인", exact: true }).click();
  await expect(page).toHaveURL(site + "/");
  await page.setViewportSize({ width: 390, height: 844 });

  const slider = page.getByRole("button", { name: /밀어서 출석을 완료해주세요/ });
  await expect(slider).toBeEnabled({ timeout: 15000 });
  const drag = async (button: typeof slider) => {
    await button.scrollIntoViewIfNeeded();
    const box = await button.boundingBox();
    if (!box) throw Error("slider missing");
    await page.mouse.move(box.x + 22, box.y + box.height / 2);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width - 12, box.y + box.height / 2, { steps: 15 });
    await page.mouse.up();
  };
  await page.evaluate(() => {
    Object.defineProperty(navigator, "geolocation", {
      configurable: true,
      value: { getCurrentPosition: (_: unknown, deny: () => void) => deny() },
    });
  });
  await drag(slider);
  await expect(
    page.getByText("위치 권한이 필요합니다. 브라우저에서 위치 권한을 허용해주세요.", {
      exact: true,
    }),
  ).toBeVisible();
  expect(writes).toEqual([]);
  await page.evaluate(() => {
    Object.defineProperty(navigator, "geolocation", {
      configurable: true,
      value: {
        getCurrentPosition: (allow: (data: unknown) => void) =>
          allow({ coords: { latitude: 35, longitude: 129 } }),
      },
    });
  });
  await drag(slider);
  await expect(page.getByText("출근이 완료되었습니다.", { exact: true })).toBeVisible();
  expect(writes).toEqual(["/api/v1/" + path + "/teacher-attendance"]);
  const out = page.getByRole("button", { name: /밀어서 퇴근을 완료해주세요/ });
  await expect(out).toBeEnabled();
  await expect(page.getByText("출근 완료!", { exact: true })).toBeHidden({ timeout: 10000 });
  await drag(out);
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.getByRole("button", { name: "취소", exact: true }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await drag(out);
  await page.getByRole("button", { name: "확인", exact: true }).click();
  await expect(page).toHaveURL(site + "/journal/write");
  expect(writes).toHaveLength(1);
});
