export interface BalanceDescriptor {
  id: string
  namespace: string
  method: string
  service: string
  invocation: { kind: 'direct' }
  parameters: []
  result: { mode: 'src-json' }
}
export function balanceDescriptor(): BalanceDescriptor
