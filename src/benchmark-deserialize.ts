/**
 * Deserialization Benchmark
 * 
 * Measures the CPU time to deserialize UserAccount buffers.
 * Compares full buffer vs truncated buffer deserialization.
 */

import { Connection, GetProgramAccountsFilter } from '@solana/web3.js';
import { performance } from 'perf_hooks';
import {
    RPC_URL,
    DRIFT_PROGRAM_ID,
    USER_ACCOUNT_DATA_SIZE,
    LEAN_SLICE_SIZE,
} from './constants';

// Simple decoder for raw buffer analysis (not full SDK decode)
function decodeHeader(buffer: Buffer): { authority: string; subAccountId: number } {
    // Skip 8-byte discriminator, read 32-byte authority
    const authority = buffer.subarray(8, 40).toString('hex');
    // subAccountId is at offset ~108 (after authority + delegate + name)
    const subAccountId = buffer.readUInt16LE(104);
    return { authority, subAccountId };
}

function decodeSpotPositionCount(buffer: Buffer): number {
    // Count non-zero spot positions (starts at offset 96, each 40 bytes)
    let count = 0;
    const SPOT_START = 96;
    const SPOT_SIZE = 40;
    for (let i = 0; i < 8; i++) {
        const offset = SPOT_START + (i * SPOT_SIZE);
        if (offset + 8 <= buffer.length) {
            const scaledBalance = buffer.readBigUInt64LE(offset);
            if (scaledBalance > 0n) count++;
        }
    }
    return count;
}

function decodePerpPositionCount(buffer: Buffer): number {
    // Count non-zero perp positions (starts at offset 416, each 112 bytes)
    let count = 0;
    const PERP_START = 416;
    const PERP_SIZE = 112;
    for (let i = 0; i < 8; i++) {
        const offset = PERP_START + (i * PERP_SIZE);
        if (offset + 16 <= buffer.length) {
            const baseAmount = buffer.readBigInt64LE(offset + 8);
            if (baseAmount !== 0n) count++;
        }
    }
    return count;
}

async function main() {
    console.log('\n');
    console.log('╔════════════════════════════════════════════════════════════╗');
    console.log('║       DESERIALIZATION BENCHMARK                            ║');
    console.log('╚════════════════════════════════════════════════════════════╝');
    console.log(`\nRPC: ${RPC_URL.substring(0, 50)}...`);

    const connection = new Connection(RPC_URL, 'confirmed');
    const filters: GetProgramAccountsFilter[] = [
        { dataSize: USER_ACCOUNT_DATA_SIZE },
    ];

    // Fetch full accounts
    console.log('\nFetching full accounts for deserialization test...');
    const fullAccounts = await connection.getProgramAccounts(DRIFT_PROGRAM_ID, {
        filters,
        // Full payload
    });
    console.log(`Fetched ${fullAccounts.length} accounts\n`);

    // Fetch lean accounts
    console.log('Fetching lean accounts...');
    const leanAccounts = await connection.getProgramAccounts(DRIFT_PROGRAM_ID, {
        filters,
        dataSlice: { offset: 0, length: LEAN_SLICE_SIZE },
    });
    console.log(`Fetched ${leanAccounts.length} accounts\n`);

    // Benchmark full deserialization
    console.log('Benchmarking full buffer deserialization...');
    const fullStart = performance.now();
    let fullSpotCount = 0;
    let fullPerpCount = 0;

    for (const account of fullAccounts) {
        const buffer = account.account.data as Buffer;
        decodeHeader(buffer);
        fullSpotCount += decodeSpotPositionCount(buffer);
        fullPerpCount += decodePerpPositionCount(buffer);
    }

    const fullTime = performance.now() - fullStart;

    // Benchmark lean deserialization
    console.log('Benchmarking lean buffer deserialization...');
    const leanStart = performance.now();
    let leanSpotCount = 0;
    let leanPerpCount = 0;

    for (const account of leanAccounts) {
        const buffer = account.account.data as Buffer;
        decodeHeader(buffer);
        leanSpotCount += decodeSpotPositionCount(buffer);
        leanPerpCount += decodePerpPositionCount(buffer);
    }

    const leanTime = performance.now() - leanStart;

    // Results
    const fullPerAccount = (fullTime / fullAccounts.length) * 1000; // microseconds
    const leanPerAccount = (leanTime / leanAccounts.length) * 1000;
    const improvement = ((fullTime - leanTime) / fullTime * 100).toFixed(1);

    console.log('\n');
    console.log('╔════════════════════════════════════════════════════════════╗');
    console.log('║                 DESERIALIZATION RESULTS                    ║');
    console.log('╠════════════════════════════════════════════════════════════╣');
    console.log(`║  Full Buffer (${USER_ACCOUNT_DATA_SIZE}B)                                      ║`);
    console.log(`║    Total Time: ${fullTime.toFixed(2)}ms                                   ║`);
    console.log(`║    Per Account: ${fullPerAccount.toFixed(2)}μs                                ║`);
    console.log(`║    Spot Positions: ${fullSpotCount}                               ║`);
    console.log(`║    Perp Positions: ${fullPerpCount}                               ║`);
    console.log('╠════════════════════════════════════════════════════════════╣');
    console.log(`║  Lean Buffer (${LEAN_SLICE_SIZE}B)                                      ║`);
    console.log(`║    Total Time: ${leanTime.toFixed(2)}ms                                   ║`);
    console.log(`║    Per Account: ${leanPerAccount.toFixed(2)}μs                                ║`);
    console.log(`║    Spot Positions: ${leanSpotCount}                               ║`);
    console.log(`║    Perp Positions: ${leanPerpCount}                               ║`);
    console.log('╠════════════════════════════════════════════════════════════╣');
    console.log(`║  Improvement: ${improvement}% faster deserialization              ║`);
    console.log('╚════════════════════════════════════════════════════════════╝');

    // Markdown
    console.log('\n\n### Markdown Table:\n');
    console.log('| Metric | Full Buffer | Lean Buffer | Improvement |');
    console.log('|--------|-------------|-------------|-------------|');
    console.log(`| Buffer Size | ${USER_ACCOUNT_DATA_SIZE}B | ${LEAN_SLICE_SIZE}B | -46% |`);
    console.log(`| Total Time | ${fullTime.toFixed(2)}ms | ${leanTime.toFixed(2)}ms | -${improvement}% |`);
    console.log(`| Per Account | ${fullPerAccount.toFixed(2)}μs | ${leanPerAccount.toFixed(2)}μs | — |`);
}

main().catch(console.error);
