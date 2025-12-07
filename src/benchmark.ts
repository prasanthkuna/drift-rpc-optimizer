/**
 * Benchmark Runner
 * 
 * Runs both Heavy and Lean clients and outputs a comparison table.
 */

import { runHeavyClient } from './heavy-client';
import { runLeanClient } from './lean-client';
import { USER_ACCOUNT_DATA_SIZE, LEAN_SLICE_SIZE } from './constants';

interface Summary {
    avgTimeMs: number;
    avgPayloadMB: number;
    avgAccountCount: number;
}

function calculateSummary(results: { timeMs: number; payloadBytes: number; accountCount: number }[]): Summary {
    const n = results.length;
    return {
        avgTimeMs: Math.round(results.reduce((s, r) => s + r.timeMs, 0) / n),
        avgPayloadMB: results.reduce((s, r) => s + r.payloadBytes, 0) / n / 1024 / 1024,
        avgAccountCount: Math.round(results.reduce((s, r) => s + r.accountCount, 0) / n),
    };
}

async function main() {
    console.log('\n');
    console.log('╔════════════════════════════════════════════════════════════╗');
    console.log('║       DRIFT RPC OPTIMIZER - BENCHMARK SUITE                ║');
    console.log('╚════════════════════════════════════════════════════════════╝');
    console.log('\n');

    // Run Heavy Client
    const heavyResults = await runHeavyClient();
    const heavySummary = calculateSummary(heavyResults);

    console.log('\n');

    // Run Lean Client
    const leanResults = await runLeanClient();
    const leanSummary = calculateSummary(leanResults);

    // Calculate deltas
    const timeDelta = ((heavySummary.avgTimeMs - leanSummary.avgTimeMs) / heavySummary.avgTimeMs * 100).toFixed(1);
    const payloadDelta = ((heavySummary.avgPayloadMB - leanSummary.avgPayloadMB) / heavySummary.avgPayloadMB * 100).toFixed(1);

    // Output comparison table
    console.log('\n');
    console.log('╔════════════════════════════════════════════════════════════╗');
    console.log('║                    BENCHMARK RESULTS                       ║');
    console.log('╠════════════════════════════════════════════════════════════╣');
    console.log('║  Metric              │ Heavy       │ Lean        │ Delta   ║');
    console.log('╠══════════════════════╪═════════════╪═════════════╪═════════╣');
    console.log(`║  Slice Size (bytes)  │ ${USER_ACCOUNT_DATA_SIZE.toString().padStart(11)} │ ${LEAN_SLICE_SIZE.toString().padStart(11)} │ -${(100 - LEAN_SLICE_SIZE / USER_ACCOUNT_DATA_SIZE * 100).toFixed(0)}%     ║`);
    console.log(`║  Avg Time (ms)       │ ${heavySummary.avgTimeMs.toString().padStart(11)} │ ${leanSummary.avgTimeMs.toString().padStart(11)} │ -${timeDelta}%   ║`);
    console.log(`║  Avg Payload (MB)    │ ${heavySummary.avgPayloadMB.toFixed(2).padStart(11)} │ ${leanSummary.avgPayloadMB.toFixed(2).padStart(11)} │ -${payloadDelta}%  ║`);
    console.log(`║  Avg Accounts        │ ${heavySummary.avgAccountCount.toString().padStart(11)} │ ${leanSummary.avgAccountCount.toString().padStart(11)} │ -       ║`);
    console.log('╚══════════════════════╧═════════════╧═════════════╧═════════╝');

    // Markdown-friendly output for README
    console.log('\n\n### Markdown Table (for README.md):\n');
    console.log('| Metric | Heavy | Lean | Delta |');
    console.log('| :--- | :--- | :--- | :--- |');
    console.log(`| Slice Size | ${USER_ACCOUNT_DATA_SIZE} bytes | ${LEAN_SLICE_SIZE} bytes | **-${(100 - LEAN_SLICE_SIZE / USER_ACCOUNT_DATA_SIZE * 100).toFixed(0)}%** |`);
    console.log(`| Avg Time | ${heavySummary.avgTimeMs}ms | ${leanSummary.avgTimeMs}ms | **-${timeDelta}%** |`);
    console.log(`| Avg Payload | ${heavySummary.avgPayloadMB.toFixed(2)} MB | ${leanSummary.avgPayloadMB.toFixed(2)} MB | **-${payloadDelta}%** |`);
    console.log(`| Accounts | ${heavySummary.avgAccountCount} | ${leanSummary.avgAccountCount} | - |`);
}

main().catch(console.error);
