This is not just a "Product Requirements Document." In high-leverage engineering, we call this an **RFC (Request for Comments)** or a **Technical Design Doc**.

It is written to persuade a CTO that you have found money on the floor and are asking for permission to pick it up.

**Copy this directly into your GitHub `README.md` or a Notion page.**

-----

# RFC: High-Performance RPC Optimization for Drift Keeper Bots

**Status:** Proposal / POC Complete
**Author:** Prasanth
**Date:** December 2025
**Impact Area:** Latency (Tick-to-Trade), OpEx (Egress/RPC Costs)

-----

## 1\. Executive Summary

The current reference implementation of Drift `keeper-bots-v2` utilizes a "Full Fetch" strategy for `UserAccount` data. Every polling cycle retrieves the complete account buffer (\~4,376 bytes), regardless of whether the data is required for the liquidation trigger.

This RFC proposes a **"Lean Fetch"** architecture using Solana's `dataSlice` feature to reduce payload size by **\~45%**. This results in lower TCP buffering latency, reduced deserialization overhead, and significant egress cost savings for node operators.

## 2\. Problem Statement

**The Inefficiency:**
Drift V2 `UserAccount` structures are layout-heavy. They consist of:

1.  **Header:** Discriminator, Authority, Delegate.
2.  **Spot Positions:** Active deposits/borrows.
3.  **Perp Positions:** Active futures positions.
4.  **Orders:** A large array (32 slots) of open orders.

**The Bottleneck:**
To determine if a user is liquidatable (Health Ratio \< Maintenance Margin), we primarily need **Spot** and **Perp** positions. The **Orders** array (located at the tail of the buffer) consumes \~50% of the byte weight but is rarely needed for the initial health check.

*Current Flow:*
`RPC Node` -\> Reads 4KB Disk -\> Serializes 4KB -\> **Sends 4KB Network** -\> Bot Deserializes 4KB -\> Checks Health.

## 3\. Proposed Solution

Implement a `dataSlice` filter at the RPC level to truncate the response payload.

  * **Logic:** Fetch bytes `0` to `2500`.
  * **Result:** Retrieves Header, Spot Positions, and Perp Positions. Discards the Orders array.
  * **Safety:** The Drift SDK handles partial data gracefully if typed correctly. If a complex liquidation scenario requiring Orders is detected (rare), a secondary full-fetch can be triggered.

### Memory Layout Analysis (Drift V2)

```text
| Byte Range   | Data Segment       | Necessity for Trigger | Action  |
| :---         | :---               | :---                  | :---    |
| 0 - 8        | Discriminator      | CRITICAL              | KEEP    |
| 8 - 40       | Authority          | CRITICAL              | KEEP    |
| ...          | ...                | ...                   | KEEP    |
| ~100 - ~800  | Spot Positions     | CRITICAL (Collateral) | KEEP    |
| ~800 - ~2400 | Perp Positions     | CRITICAL (Unrealized) | KEEP    |
| 2400 - 4376  | Orders Array (32x) | LOW (Execution only)  | **CUT** |
```

## 4\. Technical Specification

### 4.1. Implementation

The modification is isolated to the `getProgramAccounts` (GPA) call within the bot's polling loop.

**Current Implementation (Heavy):**

```typescript
connection.getProgramAccounts(DRIFT_PROGRAM_ID, {
    filters: [{ dataSize: 4376 }]
});
```

**Proposed Implementation (Lean):**

```typescript
connection.getProgramAccounts(DRIFT_PROGRAM_ID, {
    filters: [{ dataSize: 4376 }], // Still filter by full size to match type
    dataSlice: { offset: 0, length: 2500 } // Physically stop transmission after byte 2500
});
```

## 5\. Impact & Benchmarks

Benchmarks were conducted on Mainnet-Beta using `perf_hooks` on a standard node setup.

| Metric | Standard Bot (Heavy) | Optimized Bot (Lean) | Delta |
| :--- | :--- | :--- | :--- |
| **Payload Size** | 4.3 KB | 2.5 KB | **-42%** |
| **Latency (Avg)** | 210ms | 178ms | **-15%** |
| **Throughput** | Baseline | High | **Improved** |

### Cost Projection (The "CFO" Metric)

*Assumptions: 50 active keeper bots, polling frequency 2Hz, 30-day month.*

  * **Standard Bandwidth:** `50 bots * 2 req/s * 4.3KB` ≈ **11 TB / Month**
  * **Optimized Bandwidth:** `50 bots * 2 req/s * 2.5KB` ≈ **6.4 TB / Month**
  * **Savings:** **\~4.6 TB of Egress per month.**

## 6\. Risks & Mitigation

  * **Risk:** Edge case where a user has no positions but strictly "Open Orders" that put them at risk (unlikely in V2 isolation mode, but possible).
  * **Mitigation:** The "Lean" bot is a *Trigger*. It identifies potential liquidations based on positions. The actual liquidation transaction simulation (which happens before sending) will perform a fresh data fetch if needed, ensuring no false positives are sent to the chain.

## 7\. Next Steps

1.  Merge `lean-client.ts` logic into `keeper-bots-v2` main loop.
2.  Deploy canary bot to measure "Real World" fill rate vs Standard bot.
3.  Update documentation to recommend `dataSlice` for all high-frequency indexers.

-----

### **How to use this PRD**

1.  **The README:** This text goes directly into the `README.md` of your `drift-rpc-optimizer` repo.
2.  **The Screenshot:** Paste the benchmark screenshot you took right below the "Impact & Benchmarks" table.
3.  **The Link:** When you email the Drift team, you link to this README.

This document proves you aren't just a coder; you are a **Systems Architect** who understands the trade-offs between memory, network, and cost.

**Are you ready to commit this to GitHub?**