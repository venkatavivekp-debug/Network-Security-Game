import { readFileSync } from "node:fs";
import assert from "node:assert/strict";

const rows = JSON.parse(readFileSync(process.argv[2], "utf8"));
assert.equal(rows.length, 60);
const mean = xs => xs.reduce((s,x) => s+x,0) / xs.length;
console.log("intensity,mode,reference,metric,mean,sd,low95,high95");
for (const intensity of [0.2, 0.5, 0.85]) {
  const sample = rows.filter(row => row.intensity === intensity);
  assert.equal(sample.length, 20);
  sample.forEach((row,i) => assert.equal(row.seed, 20260424+i));
  const modes = ["NORMAL", "SHCS", "CPHS", "ADAPTIVE"];
  for (const [i,mode] of modes.entries()) {
    for (const reference of ["", ...modes.slice(0,i)]) {
      for (const metric of ["compromiseRatio","resilienceScore","averageRecoveryTime","userEffortScore"]) {
        const xs = sample.map(({modes:m}) => m[mode][metric] - (reference ? m[reference][metric] : 0));
        const avg = mean(xs);
        const sd = Math.sqrt(xs.reduce((sum,x) => sum+(x-avg)**2,0)/19);
        const half = 2.093 * sd / Math.sqrt(20);
        console.log([intensity,mode,reference,metric,...[avg,sd,avg-half,avg+half].map(x=>x.toFixed(6))].join(","));
      }
    }
  }
}
