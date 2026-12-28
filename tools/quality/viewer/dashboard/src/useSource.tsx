import { useEffect, useState } from "react";
import { physicalLines, type Report } from "./model";

export function sourceUrl(repository: unknown, commit: string, path: string) {
  if (
    typeof repository !== "string" ||
    !/^[a-zA-Z0-9][a-zA-Z0-9-]*\/[a-zA-Z0-9._-]+$/.test(repository)
  )
    return null;
  const repo = repository.split("/")[1];
  if (
    repo === "." ||
    repo === ".." ||
    !/^[a-f0-9]{40}$/.test(commit) ||
    !/\.tsx?$/.test(path) ||
    !path.split("/").every((part) => part && part !== "." && part !== ".." && !part.includes("\\"))
  )
    return null;
  return (
    "https://raw.githubusercontent.com/" +
    repository +
    "/" +
    commit +
    "/" +
    path.split("/").map(encodeURIComponent).join("/")
  );
}

// Existing snapshots only have line counts. When a digest is present, never
// downgrade a failed integrity check to a line count comparison.
export async function verifySource(text: string, lines: number | undefined, sha256: unknown) {
  if (physicalLines(text) !== lines) return false;
  if (sha256 === undefined) return true;
  if (typeof sha256 !== "string" || !/^[a-f0-9]{64}$/.test(sha256)) return false;
  const bytes = new TextEncoder().encode(text.replace(/\r\n/g, "\n"));
  const hash = new Uint8Array(await crypto.subtle.digest("SHA-256", bytes));
  return Array.from(hash, (byte) => byte.toString(16).padStart(2, "0")).join("") === sha256;
}

export function useSource({ snapshot, commit }: Report, path: string) {
  const file = snapshot.files.find((item) => item.path === path);
  const { analysis } = snapshot;
  const remote =
    file &&
    file.source === undefined &&
    analysis.mode === "analysis" &&
    !analysis.demo &&
    commit &&
    commit === analysis.commit;
  const repository =
    "repositoryName" in analysis ? analysis.repositoryName : "Geumjeongyahak/Frontend";
  const sha256 = file && "sha256" in file ? file.sha256 : undefined;
  const url = remote ? sourceUrl(repository, commit, path) : null;
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<{
    url: string;
    lines: number | undefined;
    sha256: unknown;
    text?: string;
  }>();
  const lines = file?.lines;
  useEffect(() => {
    if (!url) return;
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 15000);
    let current = true;
    async function read(address: string) {
      try {
        const response = await fetch(address, {
          signal: controller.signal,
          credentials: "omit",
          referrerPolicy: "no-referrer",
          redirect: "error",
        });
        if (!response.ok) throw Error("Source unavailable");
        const text = await response.text();
        if (!(await verifySource(text, lines, sha256))) throw Error("Source mismatch");
        if (current) setResult({ url: address, lines, sha256, text });
      } catch {
        if (current) setResult({ url: address, lines, sha256 });
      } finally {
        clearTimeout(timeout);
      }
    }
    void read(url);
    return () => {
      current = false;
      clearTimeout(timeout);
      controller.abort();
    };
  }, [url, lines, sha256, attempt]);

  // A delayed response from another commit or file cannot populate this pane.
  const loaded = result?.url === url && result?.lines === lines && result?.sha256 === sha256;
  const source = file?.source ?? (loaded ? result?.text : undefined);

  const state =
    source !== undefined ? "ready" : !url ? "unavailable" : !loaded ? "loading" : "error";
  function retry() {
    setResult(undefined);
    setAttempt((n) => n + 1);
  }
  return { source, state, retry } as const;
}

export function SourceStatus({
  state,
  retry,
}: Pick<ReturnType<typeof useSource>, "state" | "retry">) {
  if (state === "unavailable") return <>원문 미수집</>;
  if (state === "loading") return <>원문 불러오는 중…</>;
  if (state === "ready") return null;
  return (
    <button type="button" className="source-jump" onClick={retry}>
      원문 불러오기 실패 · 다시 시도
    </button>
  );
}
