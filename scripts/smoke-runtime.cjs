const assert = require('node:assert/strict');
(async () => {
  const { resolveHarnessRuntime } = await import('../runtime.js');
  const runtime = resolveHarnessRuntime();
  const { Context, Service } = runtime('@deepseek-ai/cordis');
  const { TypertRegistry } = runtime('@deepseek-ai/dsh-typert-registry');
  const { installApiBalanceService } = await import('../api-service.js');
  const ctx = new Context();
  new TypertRegistry(ctx);
  class Credentials extends Service {
    constructor(context) { super(context, 'credentials'); }
    async resolve(ref) { assert.equal(ref, 'DEEPSEEK_API_KEY'); return { value: 'test-key-only' }; }
  }
  new Credentials(ctx);
  globalThis.fetch = async (url, options) => {
    assert.equal(url, 'https://api.deepseek.com/user/balance');
    assert.equal(options.headers.Authorization, 'Bearer test-key-only');
    return new Response(JSON.stringify({ is_available: true, balance_infos: [{ currency: 'CNY', total_balance: '11.00', topped_up_balance: '10.00', granted_balance: '1.00' }] }), { status: 200 });
  };
  installApiBalanceService(ctx, { apiKeyEnv: { get: () => 'DEEPSEEK_API_KEY' } });
  assert(ctx.typert.local.get('deepseekApiBalance/getBalance'));
  const service = ctx.get('deepseekApiBalance');
  assert.equal(service.typertRemote.namespace, 'deepseekApiBalance');
  assert.deepEqual(await service.getBalance(), { status: 'ready', value: [{ currency: 'CNY', balance: '10.00' }], bonusWallets: [{ currency: 'CNY', balance: '1.00' }] });
  console.log('Installed Harness runtime: credential resolution, service binding and Remote registration passed.');
  const { TypertGatewayService } = runtime('@deepseek-ai/dsh-api-gateway');
  const gateway = new TypertGatewayService(ctx, { websocketHeartbeatIntervalMs: 30000, streamInboxBytes: 1048576, websocketCompression: 'none' });
  const result = await gateway.invoke({ namespace: 'deepseekApiBalance', method: 'getBalance', args: {}, peer: { id: 'test-owner', principal: { kind: 'owner' }, signal: new AbortController().signal } });
  assert.equal(result.status, 'ready');
  console.log('Actual Harness Gateway dispatched the API-key balance Remote successfully.');
  const client = new Context();
  new TypertRegistry(client);
  class Connection extends Service {
    constructor(context) {
      super(context, 'connection');
      this.interactions = 'none';
      this.rpc = {
        open: () => { throw new Error('No stream expected'); },
        call: async (_prefix, endpoint, payload) => {
          assert.equal(endpoint, 'deepseekApiBalance/getBalance');
          return { ok: true, value: await gateway.invoke({ namespace: 'deepseekApiBalance', method: 'getBalance', args: payload.args, peer: { id: 'test-owner', principal: { kind: 'owner' }, signal: new AbortController().signal } }) };
        },
      };
    }
  }
  new Connection(client);
  runtime('@deepseek-ai/dsh-api-gateway/client').apply(client);
  const { balanceDescriptor } = await import('../api-contract.js');
  const unmount = await client.remote.$mount({ package: '@local/dsh-balance', descriptors: [balanceDescriptor()] });
  const clientResult = await client.remote.deepseekApiBalance.getBalance();
  assert.equal(clientResult.ok, true);
  assert.equal(clientResult.value.status, 'ready');
  await unmount();
  console.log('Actual Harness Client mounted and called the new API balance namespace successfully.');
  await new Promise((resolve, reject) => {
    const timeout = setTimeout(() => reject(new Error('Scoped plugin test timed out')), 3000);
    client.plugin({
      name: 'balance-scoped-regression',
      inject: ['remote'],
      async apply(pluginCtx) {
        try {
          await pluginCtx.remote.$mount({ package: '@local/dsh-balance-scoped', descriptors: [balanceDescriptor()] });
          assert.throws(() => pluginCtx.remote.deepseekApiBalance, /without inject/);
          pluginCtx.inject(['remote.deepseekApiBalance'], async child => {
            try {
              const result = await child.remote.deepseekApiBalance.getBalance();
              assert.equal(result.ok, true);
              assert.equal(result.value.status, 'ready');
              clearTimeout(timeout);
              resolve();
            } catch (error) { clearTimeout(timeout); reject(error); }
          });
        } catch (error) { clearTimeout(timeout); reject(error); }
      },
    });
  });
  console.log('Scoped plugin regression: undeclared namespace is refused; injected namespace queries successfully.');
})().catch(error => { console.error(error); process.exitCode = 1; });
