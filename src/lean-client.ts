/**
 * Lean Client: Optimized Implementation
 * 
 * This script fetches Drift UserAccount data using dataSlice to truncate
 * the payload, discarding the Orders array at the tail of the buffer.
 * 
 * This is the OPTIMIZED strategy that should show:
 * - ~40% smaller payload
 * - ~15-20% lower latency
 */

import { Connection, GetProgramAccountsFilter } from '@solana/web3.js';
import { performance } from 'perf_hooks';
import {
    RPC_URL,
    DRIFT_PROGRAM_ID,
    USER_ACCOUNT_DATA_SIZE,
    LEAN_SLICE_SIZE,
    ITERATIONS,
} from './constants';

interface BenchmarkResult {
    iteration: number;
    timeMs: number;
    payloadBytes: number;
    accountCount: number;
}

export async function runLeanClient(): Promise<BenchmarkResult[]> {
    console.log('='.repeat(60));
    console.log('LEAN CLIENT: Optimized Payload Fetch (dataSlice)');
    console.log('='.repeat(60));
    console.log(`RPC URL: ${RPC_URL.substring(0, 50)}...`);
    console.log(`Slice Size: ${LEAN_SLICE_SIZE} bytes (vs ${USER_ACCOUNT_DATA_SIZE} full)`);
    console.log(`Iterations: ${ITERATIONS}`);
    console.log('');

    const connection = new Connection(RPC_URL, 'confirmed');
    const results: BenchmarkResult[] = [];

    const filters: GetProgramAccountsFilter[] = [
        { dataSize: USER_ACCOUNT_DATA_SIZE }, // Still filter by full size to match account type
    ];

    // Warm-up call
    console.log('Warming up connection...');
    await connection.getProgramAccounts(DRIFT_PROGRAM_ID, {
        filters,
        dataSlice: { offset: 0, length: 8 },
    });

    console.log('Starting benchmark...\n');

    for (let i = 0; i < ITERATIONS; i++) {
        const t0 = performance.now();

        // LEAN: Fetch SLICED account data (Header + Positions only)
        const accounts = await connection.getProgramAccounts(DRIFT_PROGRAM_ID, {
            filters,
            dataSlice: { offset: 0, length: LEAN_SLICE_SIZE }, // <-- THE KEY OPTIMIZATION
        });

        const t1 = performance.now();
        const timeMs = t1 - t0;

        // Calculate total payload size
        const totalBytes = accounts.reduce(
            (sum, acc) => sum + acc.account.data.length,
            0
        );

        const result: BenchmarkResult = {
            iteration: i + 1,
            timeMs: Math.round(timeMs),
            payloadBytes: totalBytes,
            accountCount: accounts.length,
        };

        results.push(result);

        console.log(
            `LEAN  [${i + 1}/${ITERATIONS}]: ${result.timeMs}ms | ` +
            `${result.accountCount} accounts | ` +
            `${(result.payloadBytes / 1024 / 1024).toFixed(2)} MB`
        );
    }

    return results;
}

// Run if executed directly
if (require.main === module) {
    runLeanClient()
        .then((results) => {
            const avgTime = results.reduce((s, r) => s + r.timeMs, 0) / results.length;
            const avgPayload = results.reduce((s, r) => s + r.payloadBytes, 0) / results.length;
            console.log('\n--- Summary ---');
            console.log(`Avg Time: ${Math.round(avgTime)}ms`);
            console.log(`Avg Payload: ${(avgPayload / 1024 / 1024).toFixed(2)} MB`);
        })
        .catch(console.error);
}
