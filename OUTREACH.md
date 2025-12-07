# Drift Outreach Message

## For Twitter DM / Discord / Email

---

### Subject Line (if email):
**Keeper RPC Optimization: 46% smaller payloads, 28% faster triggers**

---

### Message:

Hi 👋

I built a benchmarking tool that shows a **46% bandwidth reduction** for Drift keeper bots using Solana's `dataSlice` RPC parameter.

**Results (tested on 200k Mainnet accounts):**
- Heavy: 834 MB, 40s
- Lean: 453 MB, 29s  
- Delta: **-46% payload, -28% latency**

The optimization cuts the `orders[32]` array from the UserAccount fetch—data that's not needed for liquidation *triggers*, only for *execution*.

At high-frequency polling, this could mean significant egress savings and faster tick-to-trade.

**Repo:** https://github.com/YOUR_USERNAME/drift-rpc-optimizer

I'm looking for a systems/infra role where I can work on this kind of low-level optimization. Happy to chat if this is interesting.

— Prasanth

---

## Quick Bio (if asked):

"Systems engineer focused on Solana infrastructure. I find hidden inefficiencies at the protocol layer and fix them with surgical changes. Recent work: 46% bandwidth reduction for Drift keeper bots."

---

## Targets:

| Person | Role | Channel |
|--------|------|---------|
| Cindy Leow | Co-founder | Twitter @cindyleowtt |
| BigZ | Core Dev | Discord/Twitter |
| Drift Discord | Community | #dev-chat |

---

**Remember:** Keep it short. Link the repo. Let the numbers speak.
