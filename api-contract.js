/** The platform validates the JSON boundary; the Host validates the API response. */
export function balanceDescriptor() {
  return {
    id: '@local/dsh-balance#deepseekApiBalance/getBalance',
    namespace: 'deepseekApiBalance', method: 'getBalance', service: 'deepseekApiBalance',
    invocation: { kind: 'direct' }, parameters: [], result: { mode: 'src-json' },
  }
}
