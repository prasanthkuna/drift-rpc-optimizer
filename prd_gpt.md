Here’s the full pipeline, start to finish. No fluff.

---

## PHASE 0 – Setup (30–60 min)

1. **Create a new repo**

   * `mkdir drift-rpc-optimizer && cd drift-rpc-optimizer`
   * `npm init -y`
   * `npm install typescript ts-node @solana/web3.js @drift-labs/sdk`
   * `npx tsc --init`

2. **Basic structure**

   * `src/constants.ts`
   * `src/heavy-client.ts`
   * `src/lean-client.ts`
   * `README.md`

3. **Clone Drift keepers (for reference only)**

   * `git clone https://github.com/drift-labs/keeper-bots-v2`
   * You’ll only *read* this repo to copy connection/client patterns.

---

## PHASE 1 – Get Real Layout Numbers

4. **Find DRIFT_PROGRAM_ID**

   * From `@drift-labs/sdk` or docs (they export this).

5. **Get UserAccount size (`USER_ACCOUNT_DATA_SIZE`)**

   * Use a quick script:

     * Pick any known Drift user account (from keeper config or SDK helper).
     * `getAccountInfo(pubkey)` and log `account.data.length`.
   * Put that number into `USER_ACCOUNT_DATA_SIZE`.

6. **Find authority offset (memcmp offset)**

   * From Drift’s UserAccount layout (Rust/SDK docs).
   * If unclear: log first 64 bytes and visually confirm where authority pubkey sits.
   * Save as `AUTHORITY_OFFSET` in `constants.ts`.

7. **Find health / margin offset & length**

   * From layout / IDL; identify the field you want (e.g., health ratio or maintenance margin).
   * Compute `HEALTH_OFFSET` (byte offset) and `HEALTH_LEN` (8 or 16 bytes).
   * Add to `constants.ts`.

8. **Pick a benchmark authority**

   * Choose one active Drift user (from keeper config or SDK helper).
   * Save base58 as `AUTHORITY_PUBKEY_BASE58` in `constants.ts`.

---

## PHASE 2 – Baseline: HEAVY CLIENT

9. **Implement `constants.ts`**

   * All real values:

     * `RPC_URL`
     * `DRIFT_PROGRAM_ID`
     * `USER_ACCOUNT_DATA_SIZE`
     * `AUTHORITY_OFFSET`
     * `HEALTH_OFFSET`
     * `HEALTH_LEN`
     * `AUTHORITY_PUBKEY_BASE58`
     * `ITERATIONS` (e.g. 20–50)

10. **Write `heavy-client.ts` (baseline)**

    * Create `Connection(RPC_URL, 'confirmed')`.
    * Use `DriftClient` + `User` from `@drift-labs/sdk` (same pattern as keeper-bots).
    * Inside a loop (`ITERATIONS`):

      * `t0 = performance.now()`
      * Fetch full `UserAccount` the *standard* way (SDK helper).
      * Serialize it to string or `Buffer` to estimate bytes (`Buffer.byteLength(...)`).
      * `t1 = performance.now()`
      * Log:
        `HEAVY i: time=XX ms, payload≈YY bytes`

11. **Run baseline**

    * `RPC_URL=... npx ts-node src/heavy-client.ts`
    * Save the output to a file:
      `... > heavy.log`

---

## PHASE 3 – Optimized: LEAN CLIENT

12. **Write `lean-client.ts`**

    * Create `Connection` as above.
    * Loop `ITERATIONS` times:

      * `t0 = performance.now()`
      * Call `getProgramAccounts(DRIFT_PROGRAM_ID, { filters: [...], dataSlice: { offset: HEALTH_OFFSET, length: HEALTH_LEN } })`:

        * filters:

          * `{ dataSize: USER_ACCOUNT_DATA_SIZE }`
          * `{ memcmp: { offset: AUTHORITY_OFFSET, bytes: AUTHORITY_PUBKEY_BASE58 } }`
      * Take `accounts[0].account.data` as `Buffer`.
      * `payloadBytes = data.length`.
      * Decode first 8/16 bytes as `BigInt` (or whatever type).
      * `t1 = performance.now()`
      * Log:
        `LEAN i: time=XX ms, payload=YY bytes, raw=...`

13. **Run lean client**

    * `RPC_URL=... npx ts-node src/lean-client.ts`
    * Save output:
      `... > lean.log`

---

## PHASE 4 – Benchmark & Summarize

14. **Compute averages**

    * From `heavy.log` and `lean.log`:

      * Average `time` (ms) across iterations.
      * Average `payload` (bytes) across iterations.

15. **Build a small table (for README)**

Example structure (fill real values):

| Mode  | Avg Time (ms) | Avg Payload (bytes) | Reduction           |
| ----- | ------------- | ------------------- | ------------------- |
| Heavy | XX            | YY                  | —                   |
| Lean  | AA            | BB                  | `(YY-BB)/YY * 100%` |

16. **Rough cost example (optional but strong)**

    * Use your measured bytes + assumed calls/sec:

      * `bytes_per_call * calls_per_sec * 86400 * 30` → bytes/month.
      * Convert to GB, then to $ using public RPC/egress pricing.
    * Keep it clearly labeled as “example at N calls/sec, M bots”.

---

## PHASE 5 – Package the Repo

17. **Clean up code**

    * Add error handling (no accounts found, etc.).
    * Add comments pointing to layout source (Rust/IDL).

18. **Write `README.md`**

    * Title: `Drift RPC Optimizer: Cutting Bot Latency & Bandwidth`
    * Sections:

      * **What this is** (baseline vs lean client).
      * **How to run**:

        * `npm install`
        * Set `RPC_URL` and constants.
        * `ts-node src/heavy-client.ts`
        * `ts-node src/lean-client.ts`
      * **Results**: paste your table.
      * Optional: add one screenshot of heavy vs lean terminal side by side.

19. **Git + push**

    * `git init`
    * `.gitignore` (node_modules, logs, env)
    * `git add .`
    * `git commit -m "Drift RPC optimization benchmark"`
    * Create GitHub repo (e.g. `drift-rpc-optimizer`) and push.

---

## PHASE 6 – CFO-Style Outreach

20. **Prepare the numbers**

    * One tight paragraph:

      * Avg heavy vs lean ms.
      * Avg bytes.
      * Example cost delta at assumed scale.

21. **Write DM/email (Drift)**

    * Short subject: `Keeper RPC Optimization: smaller payloads, faster triggers`
    * Body:

      * 3 bullets:

        * “Baseline: heavy path – X ms, Y bytes.”
        * “Optimized: lean path – A ms, B bytes (C% smaller, D ms faster).”
        * “At N calls/sec per bot, that’s ≈ Q GB saved per month per bot.”
      * Link to GitHub repo.
      * One line about wanting systems/infra/low-level role.

22. **Send it to 1–2 key people**

    * Co-founder / core engineer (X/TG/email).
    * Done.

---

## PHASE 7 – Optional Next Steps

23. **Kamino Sentinel (separate repo)**

    * Tiny TS SDK wrapper enforcing LTV + decimal safety.
    * Tests + simple demo script.

24. **Jito Economy Inspector (third repo)**

    * CLI that prints tips/bundles per block from Block Engine APIs.

But first: **finish Drift benchmark, publish, send.**
