import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import http from "node:http";
import path from "node:path";
import { test, expect } from "@playwright/test";

const backendCommit = "dc1f48003764a26f3fe2ac5cbca865990228073d";
const project = "gjlearn-browser";

function hostPath(value: string) {
  if (process.platform === "win32") {
    const desktop = value.match(/^\/(?:host_mnt|run\/desktop\/mnt\/host)\/([a-z])\/(.*)$/i);
    return path.resolve(desktop ? desktop[1] + ":/" + desktop[2] : value).toLowerCase();
  }
  return path.resolve(value);
}

function requireIsolation(condition: unknown): asserts condition {
  if (!condition) throw new Error("Disposable browser stack verification failed");
}

function command(name: string, args: string[]) {
  try {
    return execFileSync(name, args, { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
  } catch {
    throw new Error("Unable to verify disposable browser stack");
  }
}

type Container = {
  Config: { Labels: Record<string, string>; Cmd: string[]; Env: string[] };
  State: { Running: boolean };
  HostConfig: {
    Tmpfs: Record<string, string> | null;
    PortBindings: Record<string, { HostIp: string; HostPort: string }[]> | null;
  };
  NetworkSettings: {
    Networks: Record<string, unknown>;
    Ports: Record<string, { HostIp: string; HostPort: string }[] | null>;
  };
  Mounts: { Source: string; Destination: string; RW: boolean }[];
};

function verifyStack() {
  requireIsolation(!process.env.DOCKER_HOST);
  const endpoint = command("docker", [
    "context",
    "inspect",
    "--format",
    "{{.Endpoints.docker.Host}}",
  ]);
  requireIsolation(endpoint.startsWith("unix://") || endpoint.startsWith("npipe://"));
  const ids = command("docker", [
    "ps",
    "-q",
    "--filter",
    "label=com.docker.compose.project=" + project,
  ])
    .split(/\s+/)
    .filter(Boolean);
  requireIsolation(ids.length === 3);
  const containers: Container[] = JSON.parse(command("docker", ["inspect", ...ids]));
  const service = (name: string) => {
    const matches = containers.filter(
      (c) => c.Config.Labels["com.docker.compose.service"] === name,
    );
    requireIsolation(matches.length === 1 && matches[0].State.Running);
    return matches[0];
  };
  const db = service("db");
  const api = service("api");
  const gateway = service("gateway");
  const directory = api.Config.Labels["com.docker.compose.project.working_dir"];
  requireIsolation(directory);
  const root = path.resolve(directory, "../..");
  const config = api.Config.Labels["com.docker.compose.project.config_files"];
  requireIsolation(
    root &&
      config &&
      path.resolve(config) === path.resolve(root, "scripts/browser-e2e/compose.yml"),
  );
  requireIsolation(command("git", ["-C", root, "rev-parse", "HEAD"]) === backendCommit);
  requireIsolation(
    command("git", [
      "-C",
      root,
      "status",
      "--porcelain",
      "--",
      "scripts/browser-e2e/compose.yml",
      "scripts/browser-e2e/application-browser.yml",
      "scripts/browser-e2e/gateway.conf",
      "src/test/java/browser/BrowserServer.java",
    ]) === "",
  );
  requireIsolation(
    db.HostConfig.Tmpfs && Object.hasOwn(db.HostConfig.Tmpfs, "/var/lib/postgresql/data"),
  );
  requireIsolation(
    !Object.values(db.HostConfig.PortBindings ?? {}).length &&
      !Object.values(api.HostConfig.PortBindings ?? {}).length,
  );
  const ports = Object.entries(gateway.NetworkSettings.Ports).filter(
    ([, bindings]) => bindings?.length,
  );
  requireIsolation(ports.length === 1 && ports[0][0] === "8080/tcp");
  requireIsolation(
    ports[0][1]?.length === 1 &&
      ports[0][1][0].HostIp === "127.0.0.1" &&
      ports[0][1][0].HostPort === "18080",
  );
  const networks = Object.keys(api.NetworkSettings.Networks);
  requireIsolation(
    networks.length === 1 &&
      Object.keys(db.NetworkSettings.Networks).length === 1 &&
      Object.hasOwn(db.NetworkSettings.Networks, networks[0]) &&
      Object.hasOwn(gateway.NetworkSettings.Networks, networks[0]),
  );
  const network = JSON.parse(command("docker", ["network", "inspect", networks[0]]));
  requireIsolation(network.length === 1 && network[0].Internal === true);
  requireIsolation(
    api.Config.Cmd.join(" ") ===
      "java -Xmx768m -cp /config:/srv/app:/srv/test:/srv/lib/* browser.BrowserServer",
  );
  requireIsolation(!api.Config.Env.some((v) => /^(SPRING_|APP_|POSTGRES_)/.test(v)));
  const mount = api.Mounts.find((m) => m.Destination === "/config/application-browser.yml");
  requireIsolation(
    mount &&
      !mount.RW &&
      hostPath(mount.Source) ===
        hostPath(path.join(root, "scripts/browser-e2e/application-browser.yml")),
  );
  const profile = readFileSync(
    path.join(root, "scripts/browser-e2e/application-browser.yml"),
    "utf8",
  );
  const gatewayMount = gateway.Mounts.find(
    (m) => m.Destination === "/etc/nginx/conf.d/default.conf",
  );
  requireIsolation(
    gatewayMount &&
      !gatewayMount.RW &&
      hostPath(gatewayMount.Source) ===
        hostPath(path.join(root, "scripts/browser-e2e/gateway.conf")),
  );
  requireIsolation(
    readFileSync(path.join(root, "scripts/browser-e2e/gateway.conf"), "utf8").includes(
      "proxy_pass http://api:8080;",
    ),
  );
  const serverMount = api.Mounts.find((m) => m.Destination === "/srv");
  requireIsolation(
    serverMount &&
      !serverMount.RW &&
      hostPath(serverMount.Source) === hostPath(path.join(root, "build/browser-e2e")),
  );
  requireIsolation(
    profile.includes("jdbc:postgresql://db:5432/browser") &&
      /flyway:\s+enabled: true/.test(profile) &&
      /mail:\s+enabled: false/.test(profile) &&
      /firebase:\s+enabled: false/.test(profile),
  );
  const source = readFileSync(path.join(root, "src/test/java/browser/BrowserServer.java"), "utf8");
  requireIsolation(
    source.includes('app.run("--spring.profiles.active=browser"') &&
      source.includes("jdbc:postgresql://db:5432/browser") &&
      source.includes("Expected an empty browser database"),
  );
}

// Direct loopback HTTP avoids proxy settings and never follows redirects.
function apiRequest(
  method: string,
  endpoint: string,
  body?: object,
  token?: string,
): Promise<{ status: number; data: unknown }> {
  return new Promise((resolve, reject) => {
    const payload = body ? JSON.stringify(body) : undefined;
    const request = http.request(
      {
        hostname: "127.0.0.1",
        port: 18080,
        path: "/api/v1/" + endpoint,
        method,
        agent: false,
        headers: {
          ...(payload
            ? { "Content-Type": "application/json", "Content-Length": Buffer.byteLength(payload) }
            : {}),
          ...(token ? { Authorization: "Bearer " + token } : {}),
        },
        timeout: 10000,
      },
      (response) => {
        let data = "";
        response.setEncoding("utf8");
        response.on("data", (chunk: string) => {
          data += chunk;
        });
        response.on("end", () => {
          try {
            const status = response.statusCode ?? 0;
            resolve({
              status,
              data: status >= 200 && status < 300 && data ? JSON.parse(data) : null,
            });
          } catch {
            reject(new Error("Invalid browser API response"));
          }
        });
      },
    );
    request.on("timeout", () => request.destroy());
    request.on("error", () => reject(new Error("Browser API unavailable")));
    request.end(payload);
  });
}

async function login(email: string) {
  const result = await apiRequest("POST", "auth/login", { email, password: "BrowserOnly1!" });
  requireIsolation(result.status === 200 && result.data);
  const token = (result.data as { accessToken?: string }).accessToken;
  requireIsolation(token);
  return token;
}

test("isolated manager and volunteer sign in with role-specific access", async () => {
  verifyStack();
  const admin = await login("admin@example.test");
  const guest = await login("guest@example.test");
  const students = await apiRequest("GET", "students", undefined, admin);
  requireIsolation(
    students.status === 200 &&
      Array.isArray(students.data) &&
      students.data.some((student: { name?: string }) => student.name === "테스트학생"),
  );
  const guestStudents = await apiRequest("GET", "students", undefined, guest);
  requireIsolation(guestStudents.status === 403);

  for (const role of ["MANAGER", "VOLUNTEER"] as const) {
    const email = role.toLowerCase() + "-" + randomUUID() + "@example.test";
    const created = await apiRequest(
      "POST",
      "users",
      {
        email,
        name: role === "MANAGER" ? "테스트운영진" : "테스트교원",
        password: "BrowserOnly1!",
        birthDate: "1990-01-01",
        role,
      },
      admin,
    );
    requireIsolation(created.status === 201);
    const token = await login(email);
    const me = await apiRequest("GET", "users/me", undefined, token);
    // Avoid assertion diagnostics containing credentials or full API responses.
    expect(me.status === 200 && (me.data as { role?: string })?.role === role).toBeTruthy();
    const roster = await apiRequest("GET", "students", undefined, token);
    expect(
      roster.status === 200 &&
        Array.isArray(roster.data) &&
        roster.data.some((student: { name?: string }) => student.name === "테스트학생"),
    ).toBeTruthy();
    const users = await apiRequest("GET", "users", undefined, token);
    expect(users.status).toBe(403);
  }
});
