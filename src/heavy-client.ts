/**
 * Heavy Client: Baseline Implementation
 * 
 * This script fetches Drift UserAccount data using the FULL payload.
 * It serves as the baseline for comparison against the optimized "Lean" client.
 */

import { Connection, GetProgramAccountsFilter } from '@solana/web3.js';
import { performance } from 'perf_hooks';
import {
    RPC_URL,
    DRIFT_PROGRAM_ID,
    USER_ACCOUNT_DATA_SIZE,
    ITERATIONS,
} from './constants';

interface BenchmarkResult {
    iteration: number;
    timeMs: number;
    payloadBytes: number;
    accountCount: number;
}

export async function runHeavyClient(): Promise<BenchmarkResult[]> {
    console.log('='.repeat(60));
    console.log('HEAVY CLIENT: Full Payload Fetch');
    console.log('='.repeat(60));
    console.log(`RPC URL: ${RPC_URL.substring(0, 50)}...`);
    console.log(`Iterations: ${ITERATIONS}`);
    console.log('');

    const connection = new Connection(RPC_URL, 'confirmed');
    const results: BenchmarkResult[] = [];

    const filters: GetProgramAccountsFilter[] = [
        { dataSize: USER_ACCOUNT_DATA_SIZE },
    ];

    // Warm-up call
    console.log('Warming up connection...');
    await connection.getProgramAccounts(DRIFT_PROGRAM_ID, {
        filters,
        dataSlice: { offset: 0, length: 8 }, // Just fetch discriminator for warmup
    });

    console.log('Starting benchmark...\n');

    for (let i = 0; i < ITERATIONS; i++) {
        const t0 = performance.now();

        // HEAVY: Fetch FULL account data
        const accounts = await connection.getProgramAccounts(DRIFT_PROGRAM_ID, {
            filters,
            // No dataSlice = full payload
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
            `HEAVY [${i + 1}/${ITERATIONS}]: ${result.timeMs}ms | ` +
            `${result.accountCount} accounts | ` +
            `${(result.payloadBytes / 1024 / 1024).toFixed(2)} MB`
        );
    }

    return results;
}

// Run if executed directly
if (require.main === module) {
    runHeavyClient()
        .then((results) => {
            const avgTime = results.reduce((s, r) => s + r.timeMs, 0) / results.length;
            const avgPayload = results.reduce((s, r) => s + r.payloadBytes, 0) / results.length;
            console.log('\n--- Summary ---');
            console.log(`Avg Time: ${Math.round(avgTime)}ms`);
            console.log(`Avg Payload: ${(avgPayload / 1024 / 1024).toFixed(2)} MB`);
        })
        .catch(console.error);
}
