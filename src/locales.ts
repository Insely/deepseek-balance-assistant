/**
 * Locale dictionaries for the balance row, its tooltip and the row's
 * configuration page. Simplified Chinese is the key-set source of truth; English
 * is checked against it at build time by `type`.
 */

/** Every key the balance bundle can translate. */
export type BalanceKey =
  | 'row.aria' | 'tooltip.apiLinks' | 'error.access-denied'
  | 'settings.credential' | 'settings.credentialRef' | 'settings.credentialHint' | 'settings.invalidRef'
  | 'source.account' | 'source.api-key' | 'source.unsupported' | 'source.none'
  | 'source.short.account' | 'source.short.api-key' | 'source.short.unsupported' | 'source.short.none'
  | 'row.noModel' | 'row.accountSignedOut' | 'tooltip.accountSignedOut' | 'error.unsupported-provider'
  | 'error.credential-read-failed'
  | 'error.network-failed'
  | 'error.plugin-unavailable'
  | 'error.transport-unavailable'
  | 'error.invalid-key'
  | 'error.rate-limited'
  | 'error.service-unavailable'
  | 'error.invalid-response'
  | 'error.key-changed'
  | 'error.request-failed'
  | 'row.label'
  | 'row.hint'
  | 'row.signedOut'
  | 'row.loading'
  | 'tooltip.label'
  | 'tooltip.total'
  | 'tooltip.recharge'
  | 'tooltip.bonus'
  | 'tooltip.updated'
  | 'tooltip.never'
  | 'tooltip.error'
  | 'tooltip.failed'
  | 'tooltip.signedOut'
  | 'tooltip.hint'
  | 'tooltip.usage'
  | 'tooltip.topUp'
  | 'tooltip.timeout'
  | 'tooltip.loading'
  | 'time.justNow'
  | 'time.seconds'
  | 'time.minutes'
  | 'time.hours'
  | 'time.days'
  | 'settings.title'
  | 'settings.description'
  | 'settings.groupRefresh'
  | 'settings.groupThreshold'
  | 'settings.polling'
  | 'settings.pollingHint'
  | 'settings.interval'
  | 'settings.intervalHint'
  | 'settings.warn'
  | 'settings.warnHint'
  | 'settings.danger'
  | 'settings.dangerHint'
  | 'settings.loading'
  | 'settings.unavailable'
  | 'settings.readOnly'
  | 'settings.invalidNumber'
  | 'settings.invalidRange'
  | 'settings.invalidOrder'
  | 'settings.saveFailed'
  | 'settings.summary'
  | 'settings.summaryOff'

/** Simplified Chinese dictionary. */
export const zh: Record<BalanceKey, string> = {
  'row.aria': '{source}余额：{amount}',
  'tooltip.apiLinks': '平台页面使用浏览器登录的账户，可能与此 API Key 所属账户不同。',
  'error.access-denied': '当前连接没有读取余额的权限',
  'settings.credential': 'API Key 余额来源',
  'settings.credentialRef': '凭据名称',
  'settings.credentialHint': '填写与 DeepSeek 模型设置相同的凭据名称，不要填写 API 密钥。',
  'settings.invalidRef': '请输入有效凭据名称，例如 DEEPSEEK_API_KEY。',
  'source.account': 'DeepSeek 账号',
  'source.api-key': 'DeepSeek API Key',
  'source.unsupported': '当前模型',
  'source.none': '未选择模型',
  'source.short.account': '账号',
  'source.short.api-key': 'API Key',
  'source.short.unsupported': '模型',
  'source.short.none': '模型',
  'row.noModel': '请选择模型',
  'row.accountSignedOut': '账号未登录',
  'tooltip.accountSignedOut': '请先登录 DeepSeek 账号，再使用该来源的模型。',
  'error.unsupported-provider': '当前模型提供方暂不支持余额查询',
  'error.credential-read-failed': '插件无法读取已保存的 API 密钥',
  'error.network-failed': '后台连接余额接口失败',
  'error.plugin-unavailable': '界面无法调用余额后台服务',
  'error.transport-unavailable': '后台网络请求组件不可用',
  'error.invalid-key': 'API 密钥无效或已失效，请在模型设置中更新',
  'error.rate-limited': '请求过于频繁，请稍后重试',
  'error.service-unavailable': 'DeepSeek 余额服务暂不可用',
  'error.invalid-response': '余额响应格式异常',
  'error.key-changed': 'API 密钥已变更，正在重新查询',
  'error.request-failed': '查询失败，请检查网络后点击刷新',
  'row.label': 'DeepSeek API 余额',
  'row.hint': '点击立即刷新',
  'row.signedOut': '未配置 API 密钥',
  'row.loading': '…',
  'tooltip.label': '余额详情',
  'tooltip.total': '总额',
  'tooltip.recharge': '充值余额',
  'tooltip.bonus': '赠金余额',
  'tooltip.updated': '上次更新：{time}',
  'tooltip.never': '尚未成功读取',
  'tooltip.error': '读取失败：{message}',
  'tooltip.failed': '服务返回读取失败',
  'tooltip.signedOut': '请在模型设置中配置 DeepSeek API 密钥，无需登录 DeepSeek 账户。',
  'tooltip.hint': '点击行即可立即刷新',
  'tooltip.usage': '用量',
  'tooltip.topUp': '充值',
  'tooltip.timeout': '请求超时',
  'tooltip.loading': '正在读取余额…',
  'time.justNow': '刚刚',
  'time.seconds': '{n} 秒前',
  'time.minutes': '{n} 分钟前',
  'time.hours': '{n} 小时前',
  'time.days': '{n} 天前',
  'settings.title': '余额显示',
  'settings.description': '余额跟随当前会话选中的模型来源，在账号余额与 API Key 余额之间自动切换。',
  'settings.groupRefresh': '刷新',
  'settings.groupThreshold': '颜色阈值（仅 CNY）',
  'settings.polling': '后台轮询',
  'settings.pollingHint': '页面可见时按固定间隔自动刷新余额。',
  'settings.interval': '轮询间隔',
  'settings.intervalHint': '毫秒，范围 15000–600000。',
  'settings.warn': '警戒阈值',
  'settings.warnHint': 'CNY 合计低于该金额时金额显示为橙色。',
  'settings.danger': '危险阈值',
  'settings.dangerHint': 'CNY 合计低于该金额时金额显示为红色，必须小于警戒阈值。',
  'settings.loading': '正在读取配置…',
  'settings.unavailable': '当前部署没有提供可写的余额配置。',
  'settings.readOnly': '当前配置为只读。',
  'settings.invalidNumber': '请输入有效数字。',
  'settings.invalidRange': '请输入 {min}–{max} 之间的整数。',
  'settings.invalidOrder': '危险阈值必须小于警戒阈值。',
  'settings.saveFailed': '保存失败，请重试。',
  'settings.summary': '每 {seconds} 秒刷新 · 警戒 ¥{warn} · 危险 ¥{danger}',
  'settings.summaryOff': '自动刷新已关闭 · 警戒 ¥{warn} · 危险 ¥{danger}',
}

/** English dictionary. */
export const en: Record<BalanceKey, string> = {
  'row.aria': '{source} balance: {amount}',
  'tooltip.apiLinks': 'Platform pages use your browser account, which may differ from this API key account.',
  'error.access-denied': 'This connection cannot read balances',
  'settings.credential': 'API-key balance source',
  'settings.credentialRef': 'Credential reference',
  'settings.credentialHint': 'Use the same credential reference as the DeepSeek model settings, never the API key itself.',
  'settings.invalidRef': 'Enter a credential name such as DEEPSEEK_API_KEY.',
  'source.account': 'DeepSeek account',
  'source.api-key': 'DeepSeek API Key',
  'source.unsupported': 'Current provider',
  'source.none': 'No model selected',
  'source.short.account': 'Account',
  'source.short.api-key': 'API Key',
  'source.short.unsupported': 'Model',
  'source.short.none': 'Model',
  'row.noModel': 'Select a model',
  'row.accountSignedOut': 'Not signed in',
  'tooltip.accountSignedOut': 'Sign in to DeepSeek to use the selected account model.',
  'error.unsupported-provider': 'Balance queries are not supported for this provider',
  'error.credential-read-failed': 'Cannot read the configured API credential',
  'error.network-failed': 'Host connection to balance API failed',
  'error.plugin-unavailable': 'Balance Host service unavailable to the UI',
  'error.transport-unavailable': 'Host HTTP transport unavailable',
  'error.invalid-key': 'Invalid API key; update it in model settings',
  'error.rate-limited': 'Rate limited; try again later',
  'error.service-unavailable': 'DeepSeek balance service unavailable',
  'error.invalid-response': 'Unexpected balance response',
  'error.key-changed': 'API key changed; refreshing',
  'error.request-failed': 'Balance request failed; check your connection',
  'row.label': 'DeepSeek API balance',
  'row.hint': 'Click to refresh now',
  'row.signedOut': 'API key not configured',
  'row.loading': '…',
  'tooltip.label': 'Balance details',
  'tooltip.total': 'Total',
  'tooltip.recharge': 'Recharge',
  'tooltip.bonus': 'Bonus',
  'tooltip.updated': 'Updated {time}',
  'tooltip.never': 'Not loaded yet',
  'tooltip.error': 'Read failed: {message}',
  'tooltip.failed': 'The service reported a failed read',
  'tooltip.signedOut': 'Configure your DeepSeek API key in model settings. Account sign-in is not required.',
  'tooltip.hint': 'Click the row to refresh now',
  'tooltip.usage': 'Usage',
  'tooltip.topUp': 'Top up',
  'tooltip.timeout': 'Request timed out',
  'tooltip.loading': 'Reading balance…',
  'time.justNow': 'just now',
  'time.seconds': '{n}s ago',
  'time.minutes': '{n}m ago',
  'time.hours': '{n}h ago',
  'time.days': '{n}d ago',
  'settings.title': 'Balance display',
  'settings.description': 'Follows the selected model provider and displays its account or API-key balance.',
  'settings.groupRefresh': 'Refresh',
  'settings.groupThreshold': 'Color thresholds (CNY only)',
  'settings.polling': 'Background polling',
  'settings.pollingHint': 'Refresh the balance on a fixed interval while the page is visible.',
  'settings.interval': 'Polling interval',
  'settings.intervalHint': 'Milliseconds, 15000–600000.',
  'settings.warn': 'Warn threshold',
  'settings.warnHint': 'The CNY total turns amber below this amount.',
  'settings.danger': 'Danger threshold',
  'settings.dangerHint': 'The CNY total turns red below this amount; it must stay below the warn threshold.',
  'settings.loading': 'Loading configuration…',
  'settings.unavailable': 'This deployment exposes no writable balance configuration.',
  'settings.readOnly': 'This configuration is read-only.',
  'settings.invalidNumber': 'Enter a valid number.',
  'settings.invalidRange': 'Enter an integer between {min} and {max}.',
  'settings.invalidOrder': 'The danger threshold must be below the warn threshold.',
  'settings.saveFailed': 'Save failed, please retry.',
  'settings.summary': 'Refresh every {seconds}s · warn ¥{warn} · danger ¥{danger}',
  'settings.summaryOff': 'Auto refresh off · warn ¥{warn} · danger ¥{danger}',
}
