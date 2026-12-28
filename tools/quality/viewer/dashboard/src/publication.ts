import type { Manifest, Snapshot } from "./model";

type Branch = Manifest["branches"][number];
type Entry = Branch["reports"][number];

export function checkManifest(manifest: Manifest, production: boolean) {
  if (manifest.schemaVersion !== 1 || !["analysis", "verification"].includes(manifest.mode))
    throw Error("지원하지 않는 이력 형식입니다.");
  if (production && manifest.mode !== "analysis")
    throw Error("공개 대시보드에서 검증 이력을 불러올 수 없습니다.");
  if (!manifest.branches.length || manifest.branches.some((b) => !b.reports.length))
    throw Error("분석 결과 없음");
  const branches = new Set<string>();
  for (const branch of manifest.branches) {
    if (
      !branch.name ||
      branches.has(branch.id ?? branch.name) ||
      !["active", "merged", "deleted"].includes(branch.status)
    )
      throw Error("브랜치 이름 또는 상태가 올바르지 않습니다.");
    branches.add(branch.id ?? branch.name);
    const ids = new Set<string>(),
      commits = new Set<string>();
    for (const report of branch.reports) {
      if (report.packed !== undefined && report.packed !== 1)
        throw Error("지원하지 않는 압축 형식");
      if (!report.id || ids.has(report.id) || !Number.isFinite(Date.parse(report.date)))
        throw Error("보고서 식별자 또는 날짜가 올바르지 않습니다.");
      ids.add(report.id);
      if (!/^(?:[a-zA-Z0-9_-]+\/)*[a-zA-Z0-9_-]+\.json$/.test(report.file))
        throw Error("보고서 경로가 올바르지 않습니다.");
      if (
        report.summaryFile !== undefined &&
        report.summaryFile !== report.file.slice(0, -5) + ".summary.json"
      )
        throw Error("요약 파일 경로가 올바르지 않습니다.");
      if (manifest.mode === "analysis") {
        if (
          branch.demo ||
          report.demoTemplate ||
          !report.commit ||
          !/^[0-9a-f]{40}$/.test(report.commit) ||
          commits.has(report.commit)
        )
          throw Error("정식 이력의 커밋 또는 데이터 유형이 올바르지 않습니다.");
        commits.add(report.commit);
      }
    }
  }
}

export function checkReport(manifest: Manifest, branch: Branch, entry: Entry, snapshot: Snapshot) {
  if (manifest.mode !== "analysis") return;
  const { analysis } = snapshot;
  if (
    analysis.mode !== "analysis" ||
    analysis.demo ||
    analysis.commit !== entry.commit ||
    analysis.branch !== branch.name
  )
    throw Error("정식 이력과 분석 결과가 일치하지 않습니다.");
  if (
    snapshot.files.some(
      (file) => "source" in file || !Number.isSafeInteger(file.lines) || file.lines! < 0,
    )
  )
    throw Error("공개 보고서에 원문이 포함되었거나 파일 줄 수가 잘못되었습니다.");
}
