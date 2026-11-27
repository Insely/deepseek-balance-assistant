# Contributing

```sh
pnpm install --frozen-lockfile --ignore-scripts
node scripts/verify.mjs
```

Use fake credentials and responses in tests. Never add real balances, keys, account tokens,
phone numbers, cookies, local session logs or personal screenshots.

Add regression coverage for changes involving model sources, credentials, late responses,
timers, parsing or service injection. State which Harness version and platform you manually
verified; do not claim platforms you did not test.

## Design boundaries

- Credentials stay in the Host. The Client receives balance values and fixed errors only.
- Account and API-key sources never silently substitute for one another.
- Unsupported providers show no unrelated DeepSeek balance or recharge destination.
- Source changes clear values and invalidate earlier results.
- Listeners and timers belong to the plugin lifecycle, not row visibility.
- Preserve upstream attribution and the MIT notice.

The optional runtime smoke test needs an installed Harness but uses simulated credentials.
Linux offline CI does not prove Linux desktop compatibility.
