/* eslint-disable @typescript-eslint/no-require-imports -- Node CommonJS CLI. */
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const { spawnSync } = require("node:child_process");

const sections = [
  "목적과 범위",
  "코드 변경",
  "참조 문서와 적용 규칙",
  "검증",
  "리뷰와 남은 작업",
  "모델 실행 기록",
  "의존성 및 관련 이슈",
];

function git(root, args) {
  return spawnSync("git", args, { cwd: root, encoding: "utf8", maxBuffer: 8 * 1024 * 1024 });
}

function safeFile(root, name) {
  if (
    !/^(?:[A-Za-z0-9_.-]+\/)*[A-Za-z0-9_.-]+$/.test(name) ||
    name.split("/").some((part) => part === "." || part === "..")
  )
    return false;
  const absolute = path.resolve(root, name);
  try {
    const real = fs.realpathSync(absolute);
    const relative = path.relative(fs.realpathSync(root), real);
    return (
      !relative.startsWith(".." + path.sep) &&
      relative !== ".." &&
      !path.isAbsolute(relative) &&
      fs.statSync(real).isFile() &&
      git(root, ["ls-files", "--error-unmatch", "--", name]).status === 0
    );
  } catch {
    return false;
  }
}

function requiredDocs(text) {
  const front = text.replace(/^\uFEFF/, "").match(/^---\r?\n([\s\S]*?)\r?\n---/);
  if (!front) return null;
  const match = front[1].match(/^required_docs:\s*\r?\n((?:[ \t]+- [^\r\n]+(?:\r?\n|$))*)/m);
  if (!match) return null;
  return [...match[1].matchAll(/^[ \t]+- ([^\r\n]+)/gm)].map((m) => m[1].trim());
}

function splitSections(body) {
  const result = {};
  const headings = [...body.matchAll(/^##\s+([^\r\n]+)\s*$/gm)];
  headings.forEach((heading, i) => {
    result[heading[1].trim()] = body
      .slice(heading.index + heading[0].length, headings[i + 1]?.index ?? body.length)
      .trim();
  });
  return result;
}

function substantive(text) {
  return text.split(/\r?\n/).some((line) => {
    const value = line
      .trim()
      .replace(/^[-*]\s*/, "")
      .trim();
    return (
      value &&
      !/^[| :\-]+$/.test(value) &&
      !/^(목적|변경 범위|제외 사항|문서 링크|리뷰 결과|잔여 위험과 후속 작업|관련 이슈 링크)$/.test(
        value,
      ) &&
      !/^(이동·분리·통합·삭제한 코드와 경로|동작 변경 여부와 영향|적용한 규칙과 예외 사유|명령 또는 시나리오)/.test(
        value,
      )
    );
  });
}

function inspect(event, root = process.cwd()) {
  const result = {
    schemaVersion: 1,
    status: "PASS",
    taskId: null,
    requiredDocs: [],
    findings: [],
    modelStatus: "missing",
  };
  const add = (code, message) => result.findings.push({ code, message });
  const pr = event && event.pull_request;
  if (!pr) {
    result.status = "SKIP";
    return result;
  }
  const title = typeof pr.title === "string" ? pr.title : "";
  const body = typeof pr.body === "string" ? pr.body : "";
  const id = title.match(/^\[(P\d+-\d{2}(?:-\d{2})*)\]\s+\S/);
  if (!id) {
    add("TITLE", "PR 제목에 작업 ID가 필요합니다.");
    result.status = "WARN";
    return result;
  }
  result.taskId = id[1];
  const parts = splitSections(body);
  for (const section of sections) {
    if (!parts[section] || !substantive(parts[section]))
      add("SECTION", "PR 섹션 내용 누락: " + section);
  }
  const task = "docs/migration/tasks/" + result.taskId + ".md";
  const phase = "docs/migration/phases/" + result.taskId.split("-")[0] + ".md";
  const docs = new Set();
  let taskText = "";
  for (const file of [phase, task]) {
    if (!safeFile(root, file)) {
      add("FILE", "추적된 명세 파일 누락 또는 경로 오류: " + file);
      continue;
    }
    const text = fs.readFileSync(path.join(root, file), "utf8");
    if (file === task) taskText = text;
    const required = requiredDocs(text);
    if (!required) add("REQUIRED_DOCS", "required_docs 누락: " + file);
    else required.forEach((doc) => docs.add(doc));
  }
  result.requiredDocs = [...docs].sort();
  const evidence = (parts["참조 문서와 적용 규칙"] ?? "") + "\n" + taskText;
  for (const doc of result.requiredDocs) {
    if (!safeFile(root, doc)) {
      add("PATH", "필수 문서 경로 오류 또는 추적 파일 누락: " + doc);
      continue;
    }
    const escaped = doc.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const matches = [
      ...evidence.matchAll(
        new RegExp(escaped + "\\s*@\\s*(sha256:[a-fA-F0-9]{64}|[a-fA-F0-9]{7,40})\\b", "g"),
      ),
    ];
    if (!matches.length) {
      add("VERSION", "문서 버전 근거 누락: " + doc);
      continue;
    }
    // Git checkout line endings differ between Windows and Linux.
    const contents = fs.readFileSync(path.join(root, doc), "utf8").replace(/\r\n/g, "\n");
    const valid = matches.some((m) => {
      const version = m[1];
      if (version.startsWith("sha256:"))
        return (
          crypto.createHash("sha256").update(contents).digest("hex") ===
          version.slice(7).toLowerCase()
        );
      const historical = git(root, ["show", version + ":" + doc]);
      return historical.status === 0 && historical.stdout.replace(/\r\n/g, "\n") === contents;
    });
    if (!valid) add("VERSION", "문서 내용과 버전 근거 불일치: " + doc);
    const line = evidence
      .split(/\r?\n/)
      .find((entry) => entry.includes(doc) && entry.includes("@"));
    if (line) {
      const remainder = line
        .replace(doc, "")
        .replace(/@\s*(sha256:[a-fA-F0-9]{64}|[a-fA-F0-9]{7,40})/g, "")
        .replace(/[\s\x60*\-:|()[\]]/g, "");
      if (!remainder) add("RULE", "적용 규칙 근거 누락: " + doc);
    }
  }

  const model = (parts["모델 실행 기록"] ?? "") + "\n" + taskText;
  const modelFields = [
    ["ROLE", /Tester|Worker|Reporter|Explorer|Orchestrator|Debugger|Specialist|역할/i],
    ["DESIGNATED", /Luna|Astra|Sol/i],
    ["EFFORT", /\b(high|medium|xhigh|low)\b/i],
    ["TRANSITION", /상향|전환|escalat/i],
    ["USAGE", /사용량|usage/i],
  ];
  for (const [code, pattern] of modelFields) {
    if (!pattern.test(model)) add("MODEL_" + code, "모델 기록 항목 누락: " + code);
  }
  const evidenceLines = model.split(/\r?\n/).filter((line) => /증거|근거|evidence/i.test(line));
  const hasEvidence = evidenceLines.some((line) => {
    if (/https:\/\/[^\s)]+/i.test(line)) return true;
    const sha = line.match(/\b[a-f0-9]{7,40}\b/i)?.[0];
    return sha && git(root, ["cat-file", "-e", sha + "^{commit}"]).status === 0;
  });
  if (!hasEvidence)
    add("MODEL_EVIDENCE", "증거 링크 또는 저장소에 존재하는 커밋 SHA가 필요합니다.");
  const unknown = /확인\s*불가|미확인|미제공|unverified|unavailable/i.test(model);
  const actual = /실제\s*(?:실행\s*)?모델|actual\s+model/i.test(model);
  const effort = /추론\s*수준|reasoning\s*(?:effort|level)/i.test(model);
  if (!actual || !effort) add("MODEL_ACTUAL", "실제 모델과 추론 수준 상태를 명시해야 합니다.");
  if (unknown && !/로그|증거|근거|지원|log|evidence/i.test(model))
    add("MODEL_REASON", "미확인 사유를 기록해야 합니다.");
  const policy = {
    Tester: ["Luna", "high"],
    Worker: ["Luna", "high"],
    Explorer: ["Luna", "high"],
    Reporter: ["Luna", "medium"],
    Orchestrator: ["Astra", "medium"],
    Debugger: ["Sol", "high"],
    Specialist: ["Astra", "high"],
  };
  for (const line of model.split(/\r?\n/)) {
    const role = Object.keys(policy).find((name) =>
      new RegExp("\\b" + name + "\\b", "i").test(line),
    );
    if (!role || !/Luna|Astra|Sol/i.test(line)) continue;
    const [expectedModel, expectedEffort] = policy[role];
    const declaredModel = line.match(/\b(Luna|Astra|Sol)\b/i)?.[1];
    const declaredEffort = line.match(/\b(high|medium|xhigh|low)\b/i)?.[1];
    if (
      declaredModel?.toLowerCase() !== expectedModel.toLowerCase() ||
      declaredEffort?.toLowerCase() !== expectedEffort
    ) {
      const escalationReason =
        /(?:상향[^\n]*사유|escalation reason)\s*[:：]\s*(?!없음|none\b)\S+/i.test(model);
      if (!escalationReason) add("MODEL_POLICY", "지정 역할과 모델 또는 추론 수준 불일치: " + role);
    }
  }
  result.modelStatus = !actual || !effort ? "missing" : "unverified";
  if (!unknown && actual && effort) {
    add("MODEL_PROOF", "실제 모델과 추론 수준은 외부 실행 로그의 독립 확인이 필요합니다.");
  }
  if (result.findings.length) result.status = "WARN";
  return result;
}

function main(args) {
  const option = (key) => {
    const i = args.indexOf(key);
    return i < 0 ? undefined : args[i + 1];
  };
  let result;
  try {
    const eventPath = option("--event") || process.env.GITHUB_EVENT_PATH;
    const event = eventPath ? JSON.parse(fs.readFileSync(eventPath, "utf8")) : {};
    result = inspect(event, option("--root") || process.cwd());
  } catch (error) {
    result = {
      schemaVersion: 1,
      status: "WARN",
      taskId: null,
      requiredDocs: [],
      findings: [{ code: "INPUT", message: String(error.message) }],
      modelStatus: "missing",
    };
  }
  const output = JSON.stringify(result, null, 2) + "\n";
  const destination = option("--output");
  if (destination) {
    fs.mkdirSync(path.dirname(destination), { recursive: true });
    fs.writeFileSync(destination, output);
  }
  process.stdout.write(output);
}

if (require.main === module) main(process.argv.slice(2));
module.exports = { inspect, requiredDocs, safeFile };
