# Security

The Host reads a configured reference through Harness credentials and sends it only to
https://api.deepseek.com/user/balance, with redirects disabled and a timeout. Account mode
uses the Harness account service. The underlying Harness owns credential storage, proxy
configuration and Remote access control.

No balance cache, telemetry or credential logs are created. The Client receives only balances
and fixed errors. Responses and decimal strings are bounded; duplicate currencies and
inconsistent totals are rejected. Late responses cannot overwrite a newer source.

For credential disclosure, cross-account data exposure or unauthorized Remote access, use
the repository's private vulnerability reporting feature if enabled. Otherwise ask the maintainer
for a private channel without posting details. Do not include real keys, tokens or unredacted logs.

Only the maintained release is intended to receive fixes. Recheck internal API compatibility
after a Harness upgrade.
