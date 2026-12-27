# HTML → React parity checklist

The original handoff prototype (`code-quality-dashboard.html`) remains the
UI and interaction reference. The dashboard uses the recorded analyzer snapshot,
not the old prototype's invented code or metric values.

| Area                  | React implementation                                                                                                                                                                                                                       |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Comparison and status | Current/reference bars, delta and reason, quality gauge, target bands, neutral changes without a fixed threshold                                                                                                                           |
| Diagnostic components | Function complexity distribution and ranking, per-file ranking, dependency relations, SCC groups, LCOM4 groups and modularity communities                                                                                                  |
| Calculation           | Variable-level and nested group evidence, numeric KaTeX substitution, explicit unavailable inputs                                                                                                                                          |
| Evidence navigation   | Expandable variable details and paged long lists, full row activation, real source spans and pair comparison                                                                                                                               |
| Duplicate code        | Preserve Sonar duplicate-group membership, including peers outside the selected file scope; never infer missing pair membership                                                                                                            |
| Scope and reference   | Source line totals, method counts/lines, class/function breadcrumb, supported-scope chips, separated measurement and target provenance                                                                                                     |
| History               | Branch persistence, prior-snapshot metadata, missing/removed/created/NA states, cross-year dates, out-of-window baseline notice, nearest ancestor fallback and latest selection restoration                                                |
| Retained changes      | Fixed PR spacing, horizontal history scrollbar, drawing animation, comparison menu, V8/Istanbul selection, actual/demo isolation, smooth main scrolling, full single-file source, Line/Lines labels                                        |
| Vertical scrolling    | Variable body, nested group and ranking list grow with the outer page; long item lists use More. Single-file source has no inner vertical scrollbar. The paired source inspector retains bounded independent viewing panes for comparison. |

## Data fidelity

- Duplicate groups are an additive schema field; previous snapshots that contain
  only flat duplicate locations can still load and must not claim a paired group.
- The eight existing synthetic snapshot templates have the same duplicate-file
  source bytes and Sonar block ranges as the verification fixture. Their group
  linkage was retained only after matching these fields.
- ESLint complexity exposes a score and location, not a list of all increment
  events. The UI reports the score (and the derived total above the base value)
  without fabricating the individual events. SonarQube issue flows are shown only
  when returned by SonarQube.
- Coverage unit lists are derived from the selected provider's captured hit maps.
  The displayed counts use that provider's original summary; a mismatch in detailed
  locations produces an explicit note instead of made-up locations.

## Regression

`npm test` renders all 471 metric records
across 51 real verification scopes, and 112 provider/coverage combinations.
React markup is rendered without a browser for all eight demo templates
(3,768 metric combinations and 896 provider/coverage combinations). The 120
history entries reference these eight explicitly synthetic templates.

`npm run build` performs the TypeScript check and production build.

`e2e/parity.spec.ts` adds browser checks for every scope/metric, grouped evidence
and nested scrolling, duplicate pairs, threshold explanations, baseline visibility
and historical selection restoration. The publication test injects a source-free report in an isolated browser context and checks line counts and duplicate ranges. Run the full suite with `npx playwright test` after installing Chromium. All application traffic in these tests stays on loopback.

### Duplicate-region regression

The detailed metric view must render one history, one diagnostic grid and one
input-variable outline (when measured). Diagnostics and EvidencePanel now use
distinct key namespaces; sharing a sibling key could leave stale duplicated
sections when changing the selected metric or scope. The redundant LCOM group
list in the evidence section was removed; the diagnostic breakdown and the
grouped calculation inputs retain their separate purposes. Offline tests enforce
the unique keys, section counts in the complete Dashboard, and one diagnostic
and measured-variable outline across all metric/provider combinations. Browser
regression assertions also check duplicate-key console warnings and section
counts during navigation.
