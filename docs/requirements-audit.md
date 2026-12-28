# Requirements audit

Page numbers refer to the supplied paper and report, not the repository README.
Java paths start at `backend/src/main/java/backend/`, JUnit names at
`backend/src/test/java/backend/`. UI paths start at `frontend/src/`.
Browser means `frontend/e2e/workflow.cjs`; HTTP denotes separate local fixture checks.

| Source and page/figure | Requirement | Implementation file or endpoint | Evidence | Status | Action |
|---|---|---|---|---|---|
| Paper p.6 Fig.1; report pp.19,54-60 | Select protection, deliver and unlock | service/MessageService.java; /message/send, received, decrypt/{id} | service/MessageAccessControlTest; browser and HTTP | IMPLEMENTED | Text messages; receiver and role checks |
| Paper Fig.1; report pp.59-60 | File upload and download | Text DTOs only | Source review | OUTSIDE IMPLEMENTED SCOPE | No binary transfer claim |
| Report pp.54-58 | NORMAL | service/CryptoService.java | service/CryptoServiceTest; browser | IMPLEMENTED | Encrypted baseline |
| Paper Fig.1; report pp.19,27-29 | Strong Hiding Commitment Scheme | service/SHCSService.java | Browser round trip; header source review | PARTIALLY IMPLEMENTED | Nested encryption; no independent key submission or formal commitment opening |
| Same | Cryptographic Puzzle Hiding Scheme | service/CPHSService.java; service/MessagePuzzleService.java | crypto/CphsMultiPuzzleIntegrationTest; browser | PARTIALLY IMPLEMENTED | Timed key gate, not packet-level hiding |
| Paper Fig.1; report pp.27-29 | Gambling/dice time-critical branch | No corresponding mode | Enum and policy inspection | MISSING | Diagram shows dice; report describes time-critical invalidation but no complete playable rules. CPHS expiry and ADAPTIVE are not dice |
| Report pp.20,25 | AONT/interleaving diagram | No equivalent transform | Crypto source review | OUTSIDE IMPLEMENTED SCOPE | Separate diagram, not implemented |
| Report pp.19,27-29 | Timestamps and expiry | dto/PuzzleChallengeResponse.java; /puzzle/solve/{id} | service/MessagePuzzleLimitsTest; browser clock | PARTIALLY IMPLEMENTED | Deadline includes offset; expires unsolved puzzles, not all messages |
| Report pp.27-29 | Packet classification | service/AttackSimulationService.java | Source inspection | PARTIALLY IMPLEMENTED | Confidence draws, not actual TCP/control parsing |
| Report pp.27-29 | Selective jamming | /attack/simulate/{messageId} | controller/AttackController.java inspection | PARTIALLY IMPLEMENTED | Threshold flag, no transmission interference; defaults predetermine static outcomes |
| Paper pp.3-5; report pp.11,16 | Attacker/defender strategy, costs, utilities and recovery | simulation/game/GameSimulationService.java | service/GameSimulationServiceTest; browser | PARTIALLY IMPLEMENTED | Budget heuristics, pre-defense then attack then repair |
| Same | SPE/Nash and UAV restoration | No solver or aircraft model | Game engine inspection | OUTSIDE IMPLEMENTED SCOPE | No equilibrium or radio validation |
| Paper pp.3-5,7-8 | Connectivity, recovery and resilience | simulation/game/NetworkGraph.java; service/EvaluationExperimentService.java | ComparisonTest | IMPLEMENTED | Original pairs retained; project metrics only |
| Paper pp.7-8; report pp.53-61 | Replicate original study and outcomes | Different scenarios and measurements | data/evaluation/README.md | OUTSIDE IMPLEMENTED SCOPE | No numerical equivalence claimed |
| Extension | ADAPTIVE, risk, behavior | adaptive/AdaptiveModePolicyService.java; adaptive/AdaptiveSecurityService.java | adaptive/AdaptiveModePolicyServiceTest; HTTP threat change | RESEARCH EXTENSION | Rules and counters, no ML |
| Extension | Admin recovery without content | controller/AdminController.java; security/AdminStepUpService.java | controller/AdminControllerTest; security/AdminStepUpServiceTest; browser | RESEARCH EXTENSION | Session-bound password check, hold and release |
| Extension | Request integrity, replay, limits | security/SensitiveRequestProtectionFilter.java; security/CustomHeaderCsrfFilter.java | security/SensitiveRequestProtectionFilterTest; security/ratelimit/RateLimitFilterTest | RESEARCH EXTENSION | Browser-readable HMAC; not session theft protection |
| Extension | Console and puzzles | pages/MessagingPage.tsx; components/cyber/PuzzleArena.tsx; pages/AdminPage.tsx | Browser | RESEARCH EXTENSION | Server-confirmed actions |
| Extension | History and paired evaluation | pages/CommandCenterPage.tsx; pages/EvaluationPage.tsx; /evaluation/compare | Browser; ComparisonTest | RESEARCH EXTENSION | Illustrative canvas; shared results |

## Browser check

Use only the disposable setup in the README. Register a dedicated sender named
`reviewadmin` through React, then log out. In the database shell of the disposable
container only, provision that account before the next login:

```sh
docker exec -it nsg-local mysql -unsg -p nsg
```
```sql
UPDATE users SET role='ADMIN' WHERE username='reviewadmin' AND role='SENDER';
```

With both servers running, set TEST_ADMIN_PASSWORD to that test account's password.
From frontend, install the browser harness separately from the application lockfile:

```sh
export TEST_ADMIN=reviewadmin
export QA_DIR="$(mktemp -d)"
npm install --prefix "$QA_DIR" playwright@1.66.1
"$QA_DIR/node_modules/.bin/playwright" install chromium
NODE_PATH="$QA_DIR/node_modules" node e2e/workflow.cjs
```

The harness uses separate Chromium contexts and creates three users per run.
Allow rate limits to refill between runs. Wrong answers and the initial unconfirmed
admin release intentionally return 400 and 403. The browser clock advances only
for the expired UI state. Server expiry is tested separately. CI runs Maven
and frontend checks, not this database-dependent workflow.

## Boundaries

This is a single-instance lab. Simulation and evaluation records are shared, not
tenant-isolated; simulation history can contain message IDs. Legacy comparison GETs
can persist runs. The React client is the supported UI; legacy server-rendered forms
do not implement the signed API workflow. No upgrade migration rewrites legacy
puzzle data. New recovered keys are encrypted, but the existing puzzle envelope
uses answer-derived XOR wrapping with low-entropy teaching challenges. Treat the
database and application server as trusted. Admin API restrictions do not protect
against a database operator. No full JVM advisory scan or accessibility audit.
