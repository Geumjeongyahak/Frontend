#!/usr/bin/env bash
set -euo pipefail

# Only a disposable runner-local Sonar instance and its own PostgreSQL.
out="$(pwd)/.quality-results/analysis/sonar"
mkdir -p "$out"
prefix="quality-${GITHUB_RUN_ID:?CI only}-${GITHUB_RUN_ATTEMPT:?CI only}"
network="$prefix-net"
pg="$prefix-pg"
server="$prefix-sonar"
scanner_work=$(mktemp -d)
cleanup() {
  docker rm -fv "$server" "$pg" >/dev/null 2>&1 || true
  docker network rm "$network" >/dev/null 2>&1 || true
  # The temporary runner is destroyed after the job; no persistent database.
}
trap cleanup EXIT

sonar_image='sonarqube@sha256:823d10b1fb7b1524c9abd339f13caefbe52a5d1e26f5b3d436099b0aa7e941dc'
# Immutable multi-platform manifests for PostgreSQL 16 and the CLI scanner.
pg_image='postgres:16@sha256:8c56a5f8982cf54400049fdfa1887ac6c3894f9a3c2e1c96646a69a7b9751084'
scanner_image='sonarsource/sonar-scanner-cli@sha256:8bb84373f00346f9a579adb7ccb2999f8cd050ab7167fa9ae08a16069de03c84'
sudo sysctl -w vm.max_map_count=524288
docker pull "$sonar_image"
docker pull "$pg_image"
docker pull "$scanner_image"
docker image inspect "$sonar_image" "$pg_image" "$scanner_image" --format '{{json .RepoDigests}}' | jq -s . > "$out/image-digests.json"
docker network create "$network" >/dev/null
dbpass=$(openssl rand -hex 24)
echo "::add-mask::$dbpass"
docker run -d --name "$pg" --network "$network" --tmpfs /var/lib/postgresql/data -e POSTGRES_USER=sonar -e POSTGRES_PASSWORD="$dbpass" -e POSTGRES_DB=sonar "$pg_image" >/dev/null
for _ in $(seq 1 30); do
  if docker exec "$pg" pg_isready -U sonar -d sonar >/dev/null; then break; fi
  sleep 2
done
docker exec "$pg" pg_isready -U sonar -d sonar
docker run -d --name "$server" --network "$network" -p 127.0.0.1:9000:9000 -e SONAR_JDBC_URL="jdbc:postgresql://$pg:5432/sonar" -e SONAR_JDBC_USERNAME=sonar -e SONAR_JDBC_PASSWORD="$dbpass" "$sonar_image" >/dev/null
export SONAR_HOST_URL=http://127.0.0.1:9000
for _ in $(seq 1 90); do
  curl -fsS "$SONAR_HOST_URL/api/system/status" > "$out/system-status.json" || true
  if jq -e '.status=="UP"' "$out/system-status.json" >/dev/null 2>&1; then break; fi
  sleep 5
done
jq -e '.status=="UP" and .version=="26.12.0.136340"' "$out/system-status.json" >/dev/null
pw="Aa1!$(openssl rand -hex 24)"
echo "::add-mask::$pw"
curl -fsS -u admin:admin -X POST "$SONAR_HOST_URL/api/users/change_password" --data-urlencode login=admin --data-urlencode previousPassword=admin --data-urlencode "password=$pw" >/dev/null
token=$(curl -fsS -u "admin:$pw" -X POST "$SONAR_HOST_URL/api/user_tokens/generate" --data-urlencode name=quality-verification | jq -er .token)
echo "::add-mask::$token"
export SONAR_TOKEN="$token"
curl -fsS -u "$token:" -X POST "$SONAR_HOST_URL/api/qualityprofiles/create" --data-urlencode language=ts --data-urlencode name=FE-Quality-TS > "$out/profile-create.json"
profile=$(jq -er '.profile.key' "$out/profile-create.json")
curl -fsS -u "$token:" -X POST "$SONAR_HOST_URL/api/qualityprofiles/activate_rule" --data-urlencode "key=$profile" --data-urlencode rule=typescript:S3776 --data-urlencode params=threshold=6 >/dev/null
curl -fsS -u "$token:" "$SONAR_HOST_URL/api/webservices/list" > "$out/webservices-schema.json"
if jq -e '.webServices[] | select(.path=="api/qualityprofiles") | .actions[] | select(.key=="set_default") | .params[] | select(.key=="key")' "$out/webservices-schema.json" >/dev/null; then
  curl -fsS -u "$token:" -X POST "$SONAR_HOST_URL/api/qualityprofiles/set_default" --data-urlencode "key=$profile" >/dev/null
else
  curl -fsS -u "$token:" -X POST "$SONAR_HOST_URL/api/qualityprofiles/set_default" --data-urlencode language=ts --data-urlencode qualityProfile=FE-Quality-TS >/dev/null
fi
curl -fsS -u "$token:" -G "$SONAR_HOST_URL/api/rules/search" --data-urlencode "qprofile=$profile" --data-urlencode activation=true --data-urlencode ps=100 > "$out/profile-active-rules.json"

sources=$(node -e 'const p=require("./tools/quality/scripts/scope.cjs").trackedSources();if(!p.length||p.some(s=>s.includes(",")||s.includes("\n")))throw Error("Invalid source list");process.stdout.write(p.join(","));')
# The tracked first-party api/vendor directory would otherwise be skipped by SonarJS.
# Project files are mounted read-only. Only the runner temp directory is writable.
docker run --rm --network "$network" --user 0:0 -e SONAR_HOST_URL="http://$server:9000" -e SONAR_TOKEN -v "$(pwd):/usr/src:ro" -v "$scanner_work:/work" "$scanner_image" \
  -Dsonar.projectKey=frontend-quality -Dsonar.sources="$sources" -Dsonar.javascript.exclusions="" -Dsonar.sourceEncoding=UTF-8 \
  -Dsonar.scm.disabled=true -Dsonar.qualitygate.wait=false -Dsonar.working.directory=/work/scanner \
  -Dsonar.scanner.metadataFilePath=/work/report-task.txt > "$out/scanner.log" 2>&1
task=$(sed -n 's/^ceTaskId=//p' "$scanner_work/report-task.txt")
test -n "$task"
for _ in $(seq 1 60); do
  curl -fsS -u "$token:" "$SONAR_HOST_URL/api/ce/task?id=$task" > "$out/ce-task.json"
  state=$(jq -r '.task.status' "$out/ce-task.json")
  if [[ "$state" == SUCCESS ]]; then break; fi
  if [[ "$state" == FAILED || "$state" == CANCELED ]]; then exit 1; fi
  sleep 3
done
test "$state" = SUCCESS
node tools/quality/analyzer/sonar-collector.mjs frontend-quality "$out"
