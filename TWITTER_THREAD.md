# Twitter Thread: Drift RPC Optimization

**Tweet 1/5 (The Hook)**
🚀 Just shipped: 46% bandwidth reduction for @DriftProtocol keeper bots.

One simple RPC change:
🔴 Before: 834 MB, 40s
🟢 After: 453 MB, 29s

The fix? Stop fetching 2KB of 'Orders' data you don't need for liquidation triggers.

Repo: https://github.com/prasanthkuna/drift-rpc-optimizer

[Attach: benchmark_comparison.png]

---

**Tweet 2/5 (The Problem)**
Drift's `UserAccount` is 4,376 bytes.
Almost HALF of that (2,048 bytes) is the `orders[32]` array.

But here's the alpha:
Liquidation triggers ONLY check `spot_positions` (collateral) and `perp_positions` (unrealized PnL).
You only need `orders` when you actually EXECUTE.

[Attach: memory_layout.png]

---

**Tweet 3/5 (The Fix)**
Solana's `getProgramAccounts` has a superpower called `dataSlice`.

Instead of fetching the full account, we slice it at byte 2,376.
We get the Header + Positions. We drop the Orders.

5 lines of code. Massive impact.

[Attach: code_diff.png]

---

**Tweet 4/5 (The Economics)**
Why care?
Keeper bots poll thousands of accounts per second.

At 200k accounts:
📉 Heavy: 834MB per poll
📈 Lean: 453MB per poll

That's ~46% less egress.
AND it deserializes faster (less data to parse = lower CPU usage = faster event loop).

---

**Tweet 5/5 (Call to Action)**
In the liquidation business, speed is profit.
- 28% faster detection
- Lower node costs
- Cleaner architecture

Grab the benchmark tool and test it yourself:
🔗 https://github.com/prasanthkuna/drift-rpc-optimizer

cc @cindyleowtt @BigZ_Pub
