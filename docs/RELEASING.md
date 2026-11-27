# 发布清单

首次创建仓库及上传步骤见 [START_HERE.md](../START_HERE.md)。当前发布说明模板见 [RELEASE_0.5.0.md](RELEASE_0.5.0.md)。

## 仓库准备

- 使用不含旧 `.git` 的源码压缩包，确认推送目标是自己的仓库。
- 保留 MIT 许可证和上游来源说明。根据实际仓库补充 repository/homepage/bugs；不要把原项目的 Issue 地址当成本分支的反馈入口。
- `private: true` 只防止误发布 npm，不妨碍公开源码。保留 `@local/dsh-balance` 可继续兼容现有安装；发布 npm 前需另行设计命名迁移。
- 安装器放在 GitHub Releases，源码仓库不提交 EXE、DMG、ZIP、缓存、依赖目录或个人数据。

## 版本和验证

插件 `package.json`、`installer/package.json` 及安装器 lockfile 的版本必须一致。更新版本和 CHANGELOG 后运行：

```sh
pnpm install --frozen-lockfile --ignore-scripts
node scripts/verify.mjs
npm pack --dry-run --ignore-scripts
```

确认打包包含 `lib/client.js`、Host 文件、运行时解析、bundle patch、语言文件、图标和许可证。图形安装器构建步骤见 [installer/README.md](../installer/README.md)。

在目标 Harness 检查账号/API 来源切换、手动刷新、凭据变更、失败后的余额清除、配置页和插件禁用/启用。安装流程在隔离 profile 验证，避免覆盖日常配置。需要时使用 `scripts/smoke-runtime.cjs`，该脚本采用模拟凭据和响应。

记录目标系统、芯片和 Harness 版本。0.5.0 的验证范围见 [VALIDATION.md](VALIDATION.md)。本地测试、交叉构建、用户反馈和目标系统实测应分别记录。仓库创建后检查远程 Actions，不把已准备的工作流当作成功运行。

## 兼容性边界

- Harness 声明范围为 `>=0.2.2-rc.5 <0.3.0-0`，范围不等于逐版测试承诺。
- 仅支持官方 DeepSeek 账号与官方 API 余额，不提供中转平台账单或单 Key 独立额度。
- API 余额读取显式配置的 `apiKeyEnv` 凭据引用；不自动检查任意提供方密钥。
- CNY 使用低余额阈值；其他币种不套用人民币阈值。
- 用量/充值页面使用浏览器登录的账户，可能与 Key 所属账户不同。
- 来源变化使旧请求结果失效，底层账号传输可能仍继续完成。

## 发布附件

提供 Windows x64 EXE、两种 Mac DMG、干净的源码 ZIP 与 SHA256SUMS.txt。对最终文件生成 SHA-256，并确认可解压、版本正确、素材随包保存、归档校验通过。

公开源码不包含 `.git`、`node_modules`、`installer/dist`、`installer/payload`、临时测试目录、密钥、`.env` 或用户日志。源码 ZIP 可额外保留构建好的 `lib/client.js`，便于本地使用。

使用构建好的确切产物验收。当前安装器未签名、公证，在发布说明中如实标注；若后续提供签名，重新生成并更新校验文件。

创建标签并上传 Release 附件前确认正文、兼容范围和验证记录一致。安装器工作流只生成下载产物，不会自动发布 Release。
