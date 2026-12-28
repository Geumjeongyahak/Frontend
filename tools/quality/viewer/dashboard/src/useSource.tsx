import { useEffect, useState } from "react";
import { physicalLines, type Report } from "./model";

export function useSource({ snapshot, commit }: Report, path: string) {
  const file = snapshot.files.find((item) => item.path === path);
  const { analysis } = snapshot;
  const remote =
    file &&
    file.source === undefined &&
    analysis.mode === "analysis" &&
    !analysis.demo &&
    commit &&
    commit === analysis.commit &&
    /^[a-f0-9]{40}$/.test(commit) &&
    /\.tsx?$/.test(path) &&
    path.split("/").every((part) => part && part !== "." && part !== ".." && !part.includes("\\"));
  const url = remote
    ? "https://raw.githubusercontent.com/Geumjeongyahak/Frontend/" +
      commit +
      "/" +
      path.split("/").map(encodeURIComponent).join("/")
    : null;
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<{ url: string; text?: string }>();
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
        if (physicalLines(text) !== lines) throw Error("Source length mismatch");
        if (current) setResult({ url: address, text });
      } catch {
        if (current) setResult({ url: address });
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
  }, [url, lines, attempt]);

  // A delayed response from another commit or file cannot populate this pane.
  const loaded = result?.url === url;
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
