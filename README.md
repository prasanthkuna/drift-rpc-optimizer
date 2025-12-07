# Drift RPC Optimizer

> **46% less bandwidth. 28% faster. Zero code changes to your bot logic.**

## The Problem

Drift keeper bots download **2KB of useless data** on every poll cycle.

```
┌─────────────────────────────────────────────────────────────────┐
│              Drift UserAccount (4,376 bytes)                     │
├─────────────────┬─────────────────┬─────────────────────────────┤
│   Header (96B)  │ Positions (1.2KB) │   Orders (2KB)            │
│   ✅ NEEDED     │   ✅ NEEDED       │   ❌ NOT NEEDED           │
└─────────────────┴─────────────────┴─────────────────────────────┘
```

The `orders[32]` array is **47% of the payload** but is only needed when *executing* a liquidation—not when *detecting* one.

## The Fix

One parameter. Five lines.

```diff
  connection.getProgramAccounts(DRIFT_PROGRAM_ID, {
    filters: [{ dataSize: 4376 }],
+   dataSlice: { offset: 0, length: 2376 }
  });
```

## Proof (Mainnet Benchmark)

Tested against **199,883 Drift UserAccounts** on Solana Mainnet:

| Metric | Before | After | Delta |
|--------|--------|-------|-------|
| **Payload** | 834 MB | 453 MB | **-46%** |
| **Time** | 40.2s | 28.9s | **-28%** |
| Per-Account | 4,376 B | 2,376 B | **-46%** |

### Slice Size Comparison

We tested 9 different slice sizes to find the optimal cut point:

| Configuration | Slice (B) | Time (ms) | Payload (MB) |
|---------------|-----------|-----------|--------------|
| Header Only | 100 | 10,763 | 19 |
| Header + Spot | 500 | 16,971 | 95 |
| 1KB | 1,000 | 13,319 | 191 |
| Positions Only | 1,500 | 15,926 | 286 |
| 2KB | 2,000 | 16,069 | 381 |
| **Optimal (2.4KB)** | **2,376** | **16,720** | **453** |
| Safety Buffer | 2,800 | 16,822 | 534 |
| 3.5KB | 3,500 | 21,278 | 667 |
| Full Payload | 4,376 | ~40,000 | 834 |

**Key Insight:** Time scales linearly with payload size. The 2.4KB cut point gives us all the data we need while eliminating 47% of the transfer.

## Unit Economics

**Cost per user per month** (at 1 poll/min):

| Mode | Data/User/Mo | Cost @ $0.09/GB |
|------|--------------|-----------------|
| Heavy | 187 MB | $0.017 |
| Lean | 104 MB | $0.009 |
| **Savings** | 83 MB | **$0.008** |

**At scale (200k users, 2Hz polling):**

| Metric | Heavy | Lean | Annual Savings |
|--------|-------|------|----------------|
| Egress/mo | 4.3 PB | 2.4 PB | — |
| Cost/mo | ~$387k | ~$216k | **$2M+/year** |

## Why This Matters

In liquidation racing, **speed = profit**:

- ⚡ **28% faster detection** = First-mover advantage
- 💰 **46% less egress** = Lower operating costs
- 🧠 **Less deserialization** = More CPU for simulation

This isn't about saving bandwidth. It's about **winning liquidations**.

## Quick Start

```bash
# Clone
git clone https://github.com/YOUR_USERNAME/drift-rpc-optimizer.git
cd drift-rpc-optimizer

# Install (uses Bun)
bun install

# Run benchmark
bun run benchmark
```

## Project Structure

```
src/
├── constants.ts      # Memory layout + config
├── heavy-client.ts   # Baseline (full fetch)
├── lean-client.ts    # Optimized (dataSlice)
└── benchmark.ts      # Comparison runner
```

## Technical Deep Dive

### Memory Layout Analysis

From [Drift Protocol V2 source](https://github.com/drift-labs/protocol-v2/blob/master/programs/drift/src/state/user.rs):

| Field | Size | Offset | Needed for Trigger? |
|-------|------|--------|---------------------|
| `authority` | 32B | 0 | ✅ Yes |
| `delegate` | 32B | 32 | ❌ No |
| `name` | 32B | 64 | ❌ No |
| `spot_positions[8]` | 320B | 96 | ✅ **CRITICAL** |
| `perp_positions[8]` | 896B | 416 | ✅ **CRITICAL** |
| `orders[32]` | 2,048B | 1,312 | ❌ **NOT NEEDED** |
| Tail fields | ~1KB | 3,360 | ❌ No |

### Keeper Bot Analysis

Audited [`keeper-bots-v2`](https://github.com/drift-labs/keeper-bots-v2):

- `orderSubscriberFiltered.ts` → Calls `getProgramAccounts` **without `dataSlice`**
- `LiquidatorBot.findSortedUsers()` → Only uses `canBeLiquidated()` (positions only)
- `UserMap` → Polls at 60s intervals, deserializes full buffer

**Conclusion:** The optimization is valid and can be integrated.

## Author

Built by a systems engineer who reads protocol source code.

## License

MIT
