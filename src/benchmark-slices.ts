/**
 * Variable Slice Size Benchmark
 * 
 * Tests different dataSlice lengths to find the optimal cut point.
 * This helps justify the 2376-byte slice and shows diminishing returns.
 */

import { Connection, GetProgramAccountsFilter } from '@solana/web3.js';
import { performance } from 'perf_hooks';
import {
    RPC_URL,
    DRIFT_PROGRAM_ID,
    USER_ACCOUNT_DATA_SIZE,
} from './constants';

const ITERATIONS = 3;

// Different slice sizes to test
const SLICE_SIZES = [
    { name: 'Header Only (100B)', size: 100 },
    { name: 'Header + Spot (500B)', size: 500 },
    { name: 'Header + Spot (1KB)', size: 1000 },
    { name: 'Positions Only (1.5KB)', size: 1500 },
    { name: 'Positions + Buffer (2KB)', size: 2000 },
    { name: 'Optimal Cut (2.4KB)', size: 2376 },
    { name: 'Safety Buffer (2.8KB)', size: 2800 },
    { name: 'Most Data (3.5KB)', size: 3500 },
    { name: 'Full Payload (4.4KB)', size: USER_ACCOUNT_DATA_SIZE },
];

interface SliceResult {
    name: string;
    sliceSize: number;
    avgTimeMs: number;
    avgPayloadMB: number;
    accountCount: number;
}

async function benchmarkSliceSize(
    connection: Connection,
    sliceSize: number,
    iterations: number
): Promise<{ avgTime: number; avgPayload: number; count: number }> {
    const filters: GetProgramAccountsFilter[] = [
        { dataSize: USER_ACCOUNT_DATA_SIZE },
    ];

    const times: number[] = [];
    const payloads: number[] = [];
    let accountCount = 0;

    for (let i = 0; i < iterations; i++) {
        const t0 = performance.now();

        const accounts = await connection.getProgramAccounts(DRIFT_PROGRAM_ID, {
            filters,
            dataSlice: sliceSize < USER_ACCOUNT_DATA_SIZE
                ? { offset: 0, length: sliceSize }
                : undefined,
        });

        const t1 = performance.now();
        times.push(t1 - t0);

        const totalBytes = accounts.reduce((sum, acc) => sum + acc.account.data.length, 0);
        payloads.push(totalBytes);
        accountCount = accounts.length;
    }

    return {
        avgTime: times.reduce((a, b) => a + b, 0) / times.length,
        avgPayload: payloads.reduce((a, b) => a + b, 0) / payloads.length,
        count: accountCount,
    };
}

async function main() {
    console.log('\n');
    console.log('╔════════════════════════════════════════════════════════════╗');
    console.log('║       VARIABLE SLICE SIZE BENCHMARK                        ║');
    console.log('╚════════════════════════════════════════════════════════════╝');
    console.log(`\nRPC: ${RPC_URL.substring(0, 50)}...`);
    console.log(`Iterations per size: ${ITERATIONS}\n`);

    const connection = new Connection(RPC_URL, 'confirmed');
    const results: SliceResult[] = [];

    // Warm up
    console.log('Warming up connection...\n');
    await connection.getProgramAccounts(DRIFT_PROGRAM_ID, {
        filters: [{ dataSize: USER_ACCOUNT_DATA_SIZE }],
        dataSlice: { offset: 0, length: 8 },
    });

    for (const slice of SLICE_SIZES) {
        console.log(`Testing: ${slice.name}...`);

        const result = await benchmarkSliceSize(connection, slice.size, ITERATIONS);

        results.push({
            name: slice.name,
            sliceSize: slice.size,
            avgTimeMs: Math.round(result.avgTime),
            avgPayloadMB: result.avgPayload / 1024 / 1024,
            accountCount: result.count,
        });

        console.log(`  → ${result.avgTime.toFixed(0)}ms, ${(result.avgPayload / 1024 / 1024).toFixed(2)} MB\n`);
    }

    // Output results table
    console.log('\n');
    console.log('╔═══════════════════════════╦════════════╦══════════╦══════════════╗');
    console.log('║ Slice Configuration       ║ Size (B)   ║ Time(ms) ║ Payload (MB) ║');
    console.log('╠═══════════════════════════╬════════════╬══════════╬══════════════╣');

    for (const r of results) {
        const name = r.name.padEnd(25);
        const size = r.sliceSize.toString().padStart(10);
        const time = r.avgTimeMs.toString().padStart(8);
        const payload = r.avgPayloadMB.toFixed(2).padStart(12);
        console.log(`║ ${name} ║ ${size} ║ ${time} ║ ${payload} ║`);
    }

    console.log('╚═══════════════════════════╩════════════╩══════════╩══════════════╝');

    // Markdown output
    console.log('\n\n### Markdown Table:\n');
    console.log('| Configuration | Slice (B) | Time (ms) | Payload (MB) | vs Full |');
    console.log('|---------------|-----------|-----------|--------------|---------|');

    const fullPayload = results[results.length - 1].avgPayloadMB;
    const fullTime = results[results.length - 1].avgTimeMs;

    for (const r of results) {
        const payloadPct = ((1 - r.avgPayloadMB / fullPayload) * 100).toFixed(0);
        const timePct = ((1 - r.avgTimeMs / fullTime) * 100).toFixed(0);
        console.log(`| ${r.name} | ${r.sliceSize} | ${r.avgTimeMs} | ${r.avgPayloadMB.toFixed(2)} | -${payloadPct}% / -${timePct}% |`);
    }
}

main().catch(console.error);
