export type MigrationStatus = "NOT RUN" | "FAIL" | "PASS" | "N/A";
export interface MigrationData {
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
