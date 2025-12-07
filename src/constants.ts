import { PublicKey } from '@solana/web3.js';

// ============================================================================
// RPC Configuration
// ============================================================================
// Bun loads .env automatically
export const RPC_URL = process.env.RPC_URL || 'https://api.mainnet-beta.solana.com';

// ============================================================================
// Drift Protocol V2 Constants
// ============================================================================

/**
 * The official Drift Protocol V2 Program ID on Solana Mainnet.
 * Source: https://github.com/drift-labs/protocol-v2
 */
export const DRIFT_PROGRAM_ID = new PublicKey('dRiftyHA39MWEi3m9aunc5MzRF1JYuBsbn6VPcn33UH');

/**
 * Full size of a Drift V2 UserAccount struct.
 * This is the `dataSize` filter value used to identify UserAccount PDAs.
 */
export const USER_ACCOUNT_DATA_SIZE = 4376;

// ============================================================================
// Memory Layout Analysis (Drift V2 UserAccount)
// ============================================================================
// | Byte Range   | Data Segment       | Use in Trigger |
// | :---         | :---               | :---           |
// | 0 - 8        | Discriminator      | CRITICAL       |
// | 8 - 40       | Authority          | CRITICAL       |
// | 40 - ~100    | Sub-account info   | CRITICAL       |
// | ~100 - ~800  | Spot Positions     | CRITICAL       |
// | ~800 - ~2400 | Perp Positions     | CRITICAL       |
// | 2400 - 4376  | Orders Array (32x) | LOW            |
// ============================================================================

/**
 * Estimated size of the Orders array in the UserAccount struct.
 * Drift V2 reserves space for 32 open orders.
 * Each Order struct is approximately 62 bytes.
 * 32 * 62 = 1984 bytes. We round up for safety.
 */
const ORDERS_ARRAY_SIZE = 2000;

/**
 * The optimized slice size for "Lean" fetching.
 * This captures Header, Spot Positions, and Perp Positions,
 * while discarding the Orders array at the tail.
 */
export const LEAN_SLICE_SIZE = USER_ACCOUNT_DATA_SIZE - ORDERS_ARRAY_SIZE;

/**
 * Offset for the 'authority' pubkey in the UserAccount layout.
 * Used for memcmp filtering to fetch a specific user's account.
 */
export const AUTHORITY_OFFSET = 8; // After the 8-byte discriminator

// ============================================================================
// Benchmark Configuration
// ============================================================================

/**
 * Number of iterations for benchmarking.
 */
export const ITERATIONS = 10;

/**
 * A sample authority pubkey for benchmarking.
 * This should be a known active Drift user.
 * You can replace this with any valid Drift user authority.
 */
export const BENCHMARK_AUTHORITY = new PublicKey(
    // This is a placeholder - we will fetch any user account for benchmarking
    '11111111111111111111111111111111'
);
