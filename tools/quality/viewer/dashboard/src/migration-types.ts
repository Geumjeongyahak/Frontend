export type MigrationStatus = "NOT RUN" | "FAIL" | "PASS" | "N/A";
export interface PhaseEvidence {
  fsd: { status: "pass" | "findings" | "unknown"; count: number | null };
  progress: {
    available: boolean;
    phase: number | null;
    task: string | null;
    pr: number | null;
    status: string | null;
    completed: {
      task: string;
      pr: number;
      commit: string;
      assignment?: "luna-high" | "astra-medium" | null;
      checks: string | null;
      review: string | null;
    }[];
  };
  performance: {
    phase: string;
    route: string;
    width: number;
    height: number;
    revision: string;
    cold: {
      loadMs: number;
      requests: number;
      transferBytes: number;
      jsEncodedBytes: number;
      overflowPx: number;
    };
    warm: {
      loadMs: number;
      requests: number;
      transferBytes: number;
      jsEncodedBytes: number;
      overflowPx: number;
    };
  }[];
}
export interface MigrationData {
  inspector?: InspectorData;
  phaseEvidence?: PhaseEvidence;
  structure: {
    available: boolean;
    businesses: {
      id: string;
      status: "planned" | "in_progress" | "migrated" | "unknown";
      legacy: string[];
      targets: string[];
      actual: string[];
    }[];
  };
  available: boolean;
  buildCommit: string | null;
  baseline: string | null;
  inventoryCommit: string | null;
  pr: number | null;
  lastMerged: { pr: number; commit: string } | null;
  businesses: { id: string; name: string; role: string; sources: string[] }[];
  routes: { id: string; url: string; file: string; businessIds: string[]; scenarioIds: string[] }[];
  scenarios: {
    id: string;
    businessId: string;
    role: string;
    level: string;
    expected: string;
    status: MigrationStatus;
    reason: string;
    resumeWhen: string;
    evidence: { commit: string; paths: string[] } | null;
  }[];
}

export interface InspectorData {
  status: "available" | "unavailable";
  kind?: "current" | "historical";
  revision?: string;
  buildRevision?: string;
  screens: {
    id: string;
    title: string;
    route: string;
    role: string;
    state: string;
    viewport: { width: number; height: number };
    scroll: { x: number; y: number };
    image: string;
    imageSha256: string;
    regions: {
      id: string;
      label: string;
      box: { x: number; y: number; width: number; height: number };
      source: {
        path: string;
        startLine: number;
        endLine: number;
        layer: string;
        slice: string;
        segment: string;
        dependencies: { path: string; typeOnly: boolean }[];
        functions?: {
          name: string;
          declaration: { path: string; startLine: number; endLine: number } | null;
        }[];
      } | null;
      links: {
        workId: string;
        scenarioIds: string[];
        apiIds: string[];
        stateIds: string[];
        flowPath: string | null;
      } | null;
    }[];
  }[];
}
