import { useEffect, useState } from "react";
import { dateLabel, type HistoryReport, type DataStore } from "./model";
import { checkManifest } from "./publication";
export function ReportMetadata({ report: r }: { report: HistoryReport }) {
  if (!r.repositoryName && !r.continuity && !r.originalTitle) return null;
  const repo =
    r.repositoryName && /^[\w.-]+\/[\w.-]+$/.test(r.repositoryName) ? r.repositoryName : null;
  const url = repo ? "https://github.com/" + repo : "";
  const changes = r.changes;
  return (
    <details className="quality-metadata" key={r.id}>
      <summary>
        PR 정보 및 변경 내역{r.official ? " · 최초 공식 기준선" : ""}
        {r.continuity?.links.length ? " · 이동 " + r.continuity.links.length + "건" : ""}
      </summary>
      {repo && r.pr && (
        <a href={url + "/pull/" + r.pr} target="_blank" rel="noreferrer">
          GitHub PR #{r.pr}
        </a>
      )}
      {r.originalTitle && r.title !== r.originalTitle && <p>최초 수집 제목 · {r.originalTitle}</p>}
      {r.titleUpdatedAt && <p>제목 변경 · {dateLabel(r.titleUpdatedAt)}</p>}
      {r.metadataCheckedAt && <p>정보 갱신 · {dateLabel(r.metadataCheckedAt)}</p>}
      {r.labels?.length ? <p>라벨 · {r.labels.join(", ")}</p> : null}
      {r.milestone && <p>마일스톤 · {r.milestone}</p>}
      {repo &&
        r.issues?.map((n) => (
          <a key={n} href={url + "/issues/" + n} target="_blank" rel="noreferrer">
            이슈 #{n}{" "}
          </a>
        ))}
      {r.metadataPartial && <p>일부 라벨 또는 이슈만 수집했습니다.</p>}
      {changes && (
        <p>
          병합 직전 대비 · 추가 {changes.added} · 수정 {changes.modified} · 삭제 {changes.deleted} ·
          이동 {changes.renamed ?? "미확인"}
        </p>
      )}
      {r.continuity?.reason && <p>이동 확인을 위한 이전 커밋을 찾지 못했습니다.</p>}
      {r.continuity?.links.map((l) => (
        <p key={l.from}>
          이동 · {l.beforePath} → {l.afterPath} ({l.kind})
        </p>
      ))}
      {r.continuity?.candidates.length ? (
        <p>연결 보류 · {r.continuity.candidates.length}건</p>
      ) : null}
      {r.gapBefore && <p>직전 측정 누락으로 비교를 보류했습니다.</p>}
      {r.orderUncertain && <p>커밋 순서를 확인할 수 없습니다.</p>}
    </details>
  );
}
export function RegistryNotice({ store }: { store: DataStore }) {
  const [changed, notify] = useState(false);
  useEffect(() => {
    if (store.mode !== "analysis") return;
    const controller = new AbortController();
    async function recheck() {
      if (document.visibilityState !== "visible") return;
      try {
        const response = await fetch("./data/index.json", {
          cache: "no-cache",
          signal: controller.signal,
        });
        if (!response.ok) return;
        const fresh = await response.json();
        checkManifest(fresh, true);
        const current = store.branches.flatMap((b) => b.reports);
        const rows = fresh.branches.flatMap(
          (b: { reports: HistoryReport[] }) => b.reports,
        ) as HistoryReport[];
        if (
          current.some((r) => rows.find((n) => n.commit === r.commit)?.title !== r.title) ||
          fresh.branches.some(
            (b: { name: string; reports: HistoryReport[] }) =>
              b.name === "dev" &&
              store.branches.find((x) => x.name === "dev")?.reports.at(-1)?.commit !==
                b.reports.at(-1)?.commit,
          )
        )
          notify(true);
      } catch {
        /* Keep the last valid snapshot when offline. */
      }
    }
    document.addEventListener("visibilitychange", recheck);
    return () => {
      controller.abort();
      document.removeEventListener("visibilitychange", recheck);
    };
  }, [store]);
  return (
    <>
      {changed && (
        <button className="v1-notice" onClick={() => location.reload()}>
          새 품질 이력 정보가 있습니다 · 새로고침
        </button>
      )}
      {store.metadataStale && (
        <div className="v1-notice">일부 PR 정보 동기화 지연 · 마지막 확인값 사용 중</div>
      )}
      {store.gaps?.map((g) => (
        <div className="v1-notice" key={g.branch + g.pr}>
          {g.branch} · PR #{g.pr} ·{" "}
          {g.status === "failed" ? "검사 실패" : g.status === "pending" ? "측정 대기" : "측정 누락"}{" "}
          {g.runId && store.repository && (
            <a href={"https://github.com/" + store.repository.name + "/actions/runs/" + g.runId}>
              실행 기록
            </a>
          )}
        </div>
      ))}
    </>
  );
}
