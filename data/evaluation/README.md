# Paired graph experiment

From the repository root, using the defaults in `backend/src/main/resources/application.properties` (no APP overrides):

```sh
cd backend
mvn -q -Dtest=ComparisonTest test
mvn -q -Dtest=ComparisonTest -Dseeds=20 test
cd ..
node data/evaluation/summarize.mjs backend/target/comparison.json | diff - data/evaluation/sensitivity.csv
```

The first command runs the production comparison service and checks all 12 aggregates against
[paired.json](paired.json). Each test overwrites `backend/target/comparison.json`.
The second experiment includes the primary seed. No diff means the sensitivity table matches.
[original.json](original.json) records the same inputs before correction at 5f48a2e, not a paper dataset.

## Design

20 nodes, 35 undirected edges, REDUNDANCY (defense budget 6), intensities I = 0.20, 0.50, 0.85.
Attack budget = 2 + round(10I); recovery budget = 2 + round(4(1-I)).
For i = 0..29 the seed is SeedUtil.mix64(20260424, "NORMAL", i), preserving the original NORMAL stream.
Each mode gets fresh nodes, identical initial properties, the same shuffled edge list and the same
initial attack RNG (seed XOR 0x9E3779B97F4A7C15). Later targets can diverge after losses.
The 30 starting draws are reused across intensities: 360 executions, not 360 independent networks.

Previously each mode used its own stream. The synthetic adaptive call requested NORMAL with live pressure.
At 0.85 that produced 0.240 compromise / 0.540 resilience versus 0.215 / 0.582 for NORMAL.
The different graph draws could produce a gap even for identical protection. Those values also used
survivors as the connectivity denominator and could treat complete loss as fully connected.

Now the synthetic sender requests ADAPTIVE with round(6I) failed logins, round(2I) puzzle failures,
no prior login or device history and explicit pressure I. The normal policy selects NORMAL 30/30 at
0.20 and SHCS 30/30 at each higher intensity. No thresholds were fitted. The old and new scales
are not directly comparable. CPHS has the smallest modeled attack multiplier (0.55 versus 0.70
for SHCS and 1 for NORMAL); these are inputs, not empirical estimates.

## Metrics

Each output is the mean of 30 runs rounded to three decimals. See EvaluationExperimentService
and simulation/game/GameSimulationService under backend/src/main/java/backend.

- Connectivity C: reachable unordered pairs divided by all original pairs, zero for fewer than two nodes.
- compromiseRatio: 1 - C after attack, including any pre-existing disconnection. Not a breach count.
- Recovery rate R: fraction of the connectivity drop restored, bounded to [0,1], 1 if no damage.
- averageRecoveryTime T: 5 + 0.25 max(0, 1.5 nodesLost + 0.7 edgesLost - 0.6 (recoveryBudget + defenseBudget)) + 8 (1.05 - R) + 4I. Model units, not elapsed seconds.
- resilienceScore: 0.55 C after attack + 0.25 R + 0.20 / (1 + T/20).
- userEffortScore: NORMAL 0, SHCS 0.15, static CPHS 3 log10(60000). Adaptive uses its selected mode; puzzle effort depends on the configured iteration and attempt limits.
- attackSuccessRate: mean modeled target success probability, not observed frequency.
- falsePositiveRate: historical field name for the fraction of communication holds; no ground truth labels.
- effectiveModes: counts of the concrete protection selected before each run.

[sensitivity.csv](sensitivity.csv) uses base seeds 20260424 through 20260443 (7,200 executions).
Blank reference means absolute estimates; otherwise each observation is mode minus reference at the
same seed. SD is the sample deviation of 20 rounded seed means or paired differences, not individual
runs. Intervals are approximate pointwise 95% t intervals (mean +/- 2.093 SD / sqrt(20)).
They describe seed sensitivity under this model, not parameter uncertainty or field performance.
