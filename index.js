/** Host configuration and the API-key balance service. Secrets stay in the Host. */

import { resolveHarnessRuntime } from './runtime.js'
import { installApiBalanceService } from './api-service.js'

const schema = resolveHarnessRuntime()('@deepseek-ai/schemastery')
const z = schema.default ?? schema

/** Row id inside a profile composition; the client UI and config form key off it. */
export const name = 'balance'

/** Read the configured credential through the platform and expose a balance-only Remote. */
export const inject = ['credentials', 'typert']

/**
 * Live plugin configuration. Every field is a volatile top-level scalar because
 * the settings form only addresses top-level paths and a save must take effect
 * without a reload.
 *
 * `dangerThresholdCny` must stay below `warnThresholdCny`; that cross-field
 * rule is enforced by the row's configuration page, since schemastery validates
 * one field at a time.
 */
export const Config = z
  .object({
    apiKeyEnv: z.string().role('credential-ref').default('DEEPSEEK_API_KEY').volatile(),
    /** Whether the fallback poll runs while the page is visible. */
    pollingEnabled: z.boolean().default(true).volatile(),
    /** Poll interval in milliseconds. */
    pollingIntervalMs: z.number().step(1).min(15000).max(600000).default(60000).volatile(),
    /** CNY total below which the amount turns amber. */
    warnThresholdCny: z.number().default(10).volatile(),
    /** CNY total below which the amount turns red; must stay below the warn threshold. */
    dangerThresholdCny: z.number().default(1).volatile(),
  })

/** Mount the Host service; the client owns rendering and refresh scheduling. */
export function apply(ctx, config) { installApiBalanceService(ctx, config) }
