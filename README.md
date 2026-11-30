# DeepSeek 余额助手

![DeepSeek 余额助手](assets/brand/readme-cover-transparent.png)

**选中哪个模型，就查看对应来源的余额。** 为 DeepSeek Harness 提供账号与官方 API Key 余额显示。

[English](README.en.md) · [更新记录](CHANGELOG.md) · [问题排查](docs/TROUBLESHOOTING.md) · [贡献指南](CONTRIBUTING.md)

## 安装

在本仓库右侧 **Releases** 下载对应平台安装包。Windows / Mac 当前使用 **0.5.0**；新增 **0.6.0 Linux x86_64 试用版**，使用前请阅读 [Linux 说明](docs/LINUX.md)。图形安装器无需另外安装 Node.js。

| 系统 | 下载文件 |
| --- | --- |
| Windows x64 | `Model-Balance-0.5.0-win-x64.exe` |
| Mac · Apple Silicon（M 系列） | `Model-Balance-0.5.0-mac-arm64.dmg` |
| Mac · Intel | `Model-Balance-0.5.0-mac-x64.dmg` |
| Linux x86_64 · 试用版 | `Model-Balance-0.6.0-linux-x86_64.AppImage` / `Model-Balance-0.6.0-linux-x64.tar.gz` |

1. 安装并打开一次 DeepSeek Harness，完成初始化，然后从应用菜单彻底退出。
2. Windows 双击 EXE；Mac 打开 DMG，再双击里面的「双击运行安装器」，无需拖放。
3. 安装器会自动扫描 Harness。点击「安装插件」，完成后重新打开 Harness。

已安装时可直接更新；找不到应用时可重新扫描或手动选择。关闭安装器、弹出 DMG 不影响已安装的插件。首次安装可能需要联网下载共享依赖。当前分发包未签名，也未进行 Apple 公证。

<details>
<summary>查看安装界面</summary>

![安装界面](docs/installer.png)

</details>

## 功能

| 当前模型来源 | 显示的余额 |
| --- | --- |
| DeepSeek 账号 | Harness 当前登录账号的余额，包含赠金 |
| DeepSeek 官方 API Key | 插件配置所引用的 Key 所属 API 账户余额 |
| 其他提供方 | 显示暂不支持，不显示无关账户余额 |
| 尚未选择模型 | 提示选择模型 |

- 随会话、模型来源、凭据和登录状态变化刷新，切换来源时清除旧金额。
- 点击刷新、任务结束刷新、窗口恢复刷新，以及页面可见时的定时刷新。
- 查看充值余额、赠金和更新时间，支持多币种及 CNY 低余额提醒。
- 中英文界面，Windows 和 macOS 图形安装、更新、卸载。

余额属于账户，**不是单独某个 Key 的额度，也不是当前会话的花费**。同一账户创建的多个 Key 通常共享该账户余额。

## 配置

打开 **插件 → DeepSeek 余额助手 → 配置**。

| 配置项 | 默认值 | 说明 |
| --- | --- | --- |
| `apiKeyEnv` | `DEEPSEEK_API_KEY` | Harness 中的凭据引用名称，不是密钥本身 |
| `pollingEnabled` | `true` | 页面可见时自动刷新 |
| `pollingIntervalMs` | `60000` | 刷新间隔，范围 15000–600000 毫秒 |
| `warnThresholdCny` | `10` | CNY 余额低于此值时显示橙色 |
| `dangerThresholdCny` | `1` | 显示红色的阈值，需小于警戒值 |

API 模式请将 `apiKeyEnv` 设置为模型使用的同一凭据引用；不要把 `sk-…` 密钥原文填入该字段。插件根据当前模型的来源切换账号/API 模式，API 余额使用此处配置的引用，不会自动读取任意提供方的密钥。

仅支持官方 DeepSeek 账号及官方 API，不支持中转平台的余额接口。「用量 / 充值」网页使用浏览器登录的账户，可能与 API Key 所属账户不同。

## 兼容性

- Harness 声明范围：`>=0.2.2-rc.5 <0.3.0-0`；`0.3` 系列尚未声明支持。
- Mac Apple Silicon：已在 Harness Desktop `0.2.2-rc.5` 验证，0.5.0 安装器已完成安装、卸载和错误详情复制测试。
- Windows x64：用户确认 0.4.4 在升级 Harness 后可用；0.5.0 已重新构建，尚未在本次开发环境进行 Windows 实机验收。
- Intel Mac：已构建并校验 DMG，尚未完成实机界面验收。Linux 新增兼容桌面运行时的安装适配，真实 Harness 余额端到端验证仍待完成；Web 同样待验收。

插件依赖 Harness 内部接口，声明范围不代表每个版本均已测试。模型升级通常不要求同步更新插件；Harness 接口变化时可能需要适配。详见 [验证记录](docs/VALIDATION.md)。

## 隐私与安全

凭据在 Host 后台读取，仅发送至固定的官方余额接口，并禁止重定向。客户端只接收余额和固定错误码，不接收密钥或认证头。插件不持久保存余额，不记录凭据、余额或 Cookie，也没有遥测；账号模式使用 Harness 账号服务。

参见 [安全说明](SECURITY.md)。反馈问题时请勿公开密钥或未经脱敏的日志。

## 开发

需要 Node.js `^22.19.0 || >=24` 与 pnpm `11.25.0`；推荐 Node.js 24。

```sh
pnpm install --frozen-lockfile --ignore-scripts
node scripts/verify.mjs
```

验证包含类型检查、自动测试、客户端构建及渲染/生命周期检查，使用模拟凭据和响应。构建结果位于 `lib/client.js`。CI 配置覆盖 Windows、macOS、Linux 的 Node.js 22/24；配置存在不代表远程 CI 已运行通过。

从源码链接安装前，先打开一次 Harness 并完整退出：

```sh
node scripts/desktop-install.mjs --check
node scripts/desktop-install.mjs --install
```

自动检测不到时追加 `--harness-dir "你的 Harness 安装目录"`。源码链接安装需要保留源码目录及开发依赖；图形安装不依赖源码目录。卸载可用安装器，或运行 `node scripts/desktop-install.mjs --uninstall`。

- [图形安装器构建](installer/README.md)
- [Windows 源码安装](docs/WINDOWS.md)
- [Linux 安装与适配范围](docs/LINUX.md)
- [问题排查](docs/TROUBLESHOOTING.md)
- [创建仓库与首次发布](START_HERE.md)
- [发布清单](docs/RELEASING.md)
- [品牌素材和生成提示词](docs/BRANDING.md)

## 来源与许可

代码采用 [MIT 许可证](LICENSE)，基于 [ECHOUniverse/dsh-balance](https://github.com/ECHOUniverse/dsh-balance)，保留上游版权声明。修改来源和素材说明见 [NOTICE.md](NOTICE.md)。

这是社区项目，与 DeepSeek 没有隶属或背书关系。包名保留 `@local/dsh-balance` 以兼容现有安装，不要与上游版本同时安装在同一个 profile 中。
