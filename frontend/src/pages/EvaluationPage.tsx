import { useEffect, useState } from "react";
import type { EvaluationRunResponse } from "../api/types";
import { ApiError, apiRequest } from "../api/client";
import { simulationApi } from "../api/simulation";

export function EvaluationPage() {
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [items, setItems] = useState<EvaluationRunResponse[]>([]);

  const [intensity, setIntensity] = useState("0.85");
  const [metrics, setMetrics] = useState<Record<string, {
    compromiseRatio: number; resilienceScore: number; averageRecoveryTime: number;
    userEffortScore: number; effectiveModes: Record<string, number>;
  }>>({});

  async function compare() {
    setBusy(true);
    setNotice(null);
    setMetrics({});
    try {
      setMetrics(await apiRequest<typeof metrics>(
        `/evaluation/compare?attackIntensity=${intensity}&numberOfRuns=30&seed=20260424&numNodes=20&numEdges=35&defenseStrategy=REDUNDANCY`
      ));
    } catch (err) {
      setNotice(err instanceof ApiError ? err.message : "Comparison failed.");
    } finally {
      setBusy(false);
    }
  }

  async function load() {
    setNotice(null);
    setBusy(true);
    try {
      const data = await simulationApi.evaluations();
      setItems(data);
    } catch (err) {
      if (err instanceof ApiError) setNotice(err.details?.length ? `${err.message}: ${err.details.join("; ")}` : err.message);
      else setNotice("Failed to load evaluations.");
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    const id = setTimeout(load, 0);
    return () => clearTimeout(id);
  }, []);

  return (
    <div className="cc-page">
      <section className="cc-surface" style={{ padding: 0 }}>
        <div className="cc-panel-header">
          <div className="cc-panel-title">Evaluation Dashboard</div>
          <button className="cc-btn cc-btn--ghost" type="button" onClick={() => void load()} disabled={busy}>
            Refresh
          </button>
        </div>
        <div className="cc-panel-body">
          {notice ? <div className="cc-notice">{notice}</div> : null}
          <h2>Paired simulation</h2>
          <p>30 runs per mode · 20 nodes · 35 edges · Redundancy · Seed 20260424</p>
          <label>Attack intensity{" "}
            <select className="cc-input" style={{width:"auto"}} value={intensity} disabled={busy}
              onChange={e => { setIntensity(e.target.value); setMetrics({}); }}>
              {["0.20", "0.50", "0.85"].map(i => <option key={i}>{i}</option>)}
            </select>
          </label>{" "}
          <button className="cc-btn" disabled={busy} onClick={() => void compare()}>Compare modes</button>
          {Object.keys(metrics).length > 0 && <div style={{overflowX:"auto", marginTop:16}}>
            <table style={{width:"100%", textAlign:"left", borderSpacing:10}}>
              <caption>Simulated means · time and effort are model scores</caption>
              <thead><tr>{["Mode", "Effective", "Compromise", "Resilience", "Recovery time", "Effort"].map(
                label => <th key={label}>{label}</th>)}</tr></thead>
              <tbody>{Object.entries(metrics).map(([name, m]) => <tr key={name}>
                <th>{name}</th>
                <td>{Object.entries(m.effectiveModes).map(([mode,n]) => mode + ": " + n).join(", ")}</td>
                <td>{m.compromiseRatio}</td><td>{m.resilienceScore}</td>
                <td>{m.averageRecoveryTime}</td><td>{m.userEffortScore}</td>
              </tr>)}</tbody>
            </table>
          </div>}
          <h2>Advanced runs</h2>
          {!items.length ? (
            <div className="cc-empty">{busy ? "Loading..." : "No saved advanced evaluations."}</div>
          ) : (
            <div className="cc-eval-grid">
              {items.map((e) => (
                <div key={e.evaluationRunId} className="cc-surface" style={{ padding: 12 }}>
                  <div style={{ display: "flex", justifyContent: "space-between", gap: 12, alignItems: "baseline" }}>
                    <div style={{ fontWeight: 950, letterSpacing: "-0.02em" }}>{e.scenarioName}</div>
                    <div className="cc-userchip">#{e.evaluationRunId}</div>
                  </div>
                  <div style={{ marginTop: 10, display: "grid", gap: 8 }}>
                    <div className="cc-result-row">
                      <span>Algorithm</span>
                      <span>{e.algorithmType}</span>
                    </div>
                    <div className="cc-result-row">
                      <span>Rounds</span>
                      <span>{e.rounds}</span>
                    </div>
                    <div className="cc-result-row">
                      <span>Repetitions</span>
                      <span>{e.repetitions}</span>
                    </div>
                    <div className="cc-result-row">
                      <span>MTD / Deception</span>
                      <span>
                        {e.enableMTD ? "on" : "off"} / {e.enableDeception ? "on" : "off"}
                      </span>
                    </div>
                    <div style={{ color: "var(--cc-muted)", fontWeight: 900, fontSize: 12, letterSpacing: "0.12em", textTransform: "uppercase", marginTop: 6 }}>
                      Aggregate metrics (raw)
                    </div>
                    <pre
                      style={{
                        margin: 0,
                        padding: 12,
                        borderRadius: 14,
                        border: "1px solid rgba(123, 145, 189, 0.18)",
                        background: "rgba(7, 11, 18, 0.50)",
                        color: "rgba(234, 242, 255, 0.90)",
                        overflow: "auto",
                        maxHeight: 220,
                      }}
                    >
                      {JSON.stringify(e.aggregateMetrics ?? {}, null, 2)}
                    </pre>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}

