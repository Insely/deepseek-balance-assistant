import { resolveHarnessRuntime } from './runtime.js'
import { balanceDescriptor } from './api-contract.js'
import { readApiBalance } from './api-balance.js'

/** Use the installed Harness runtime so the Service shares its Cordis instance. */
export function installApiBalanceService(ctx, config) {
  const runtime = resolveHarnessRuntime()
  const { Service } = runtime('@deepseek-ai/cordis')
  const { bindTypertRemote } = runtime('@deepseek-ai/dsh-typert-protocol')
  class ApiBalanceService extends Service {
    constructor(context) {
      super(context, 'deepseekApiBalance')
      this.typertRemote = bindTypertRemote(this, 'deepseekApiBalance')
    }
    async getBalance() {
      return readApiBalance(async () => {
        const ref = config.apiKeyEnv.get()
        const hit = await this.ctx.credentials.resolve(ref)
        return hit?.value
      })
    }
  }
  new ApiBalanceService(ctx)
  ctx.typert.register({
    package: '@local/dsh-balance-api', face: 'host', schemas: [],
    model: { services: [], events: [], objects: [] },
    invocations: [balanceDescriptor()],
  })
}
