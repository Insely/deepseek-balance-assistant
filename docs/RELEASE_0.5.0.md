# DeepSeek 余额助手 v0.5.0

选中哪个模型，就查看对应来源的余额。适用于 DeepSeek Harness 的社区插件，支持账号和官方 API Key 账户余额。

## 功能

- 跟随当前模型来源切换账号 / API 余额，显示充值余额、赠金及更新时间。
- 手动、任务结束、窗口恢复和定时刷新；支持 CNY 低余额提醒。
- Windows / macOS 图形安装器自动扫描 Harness，支持更新和卸载。
- 统一鲸鱼女仆主题的插件头像、项目封面及安装器图标。
- 包含先前版本的缓存库迁移、Windows 双路径接口和错误详情复制修复。

## 下载

| 系统 | 附件 |
| --- | --- |
| Windows x64 | Model-Balance-0.5.0-win-x64.exe |
| Mac M 系列 | Model-Balance-0.5.0-mac-arm64.dmg |
| Intel Mac | Model-Balance-0.5.0-mac-x64.dmg |
| 开发者源码 | deepseek-model-balance-0.5.0-github.zip |

文件校验见 SHA256SUMS.txt。先打开一次 Harness 并完整退出，再运行安装器。Mac 打开 DMG 后双击「双击运行安装器」，无需拖放。安装后重新打开 Harness。

## 要求与验证范围

Harness 声明范围：`>=0.2.2-rc.5 <0.3.0-0`。旧版需先升级，`0.3` 系列尚未声明支持。

Mac Apple Silicon 已完成 0.5.0 安装器扫描、真实安装、卸载和错误详情复制测试；离线检查 135 项测试通过，1 项 Windows 专用测试在 Mac 上跳过。Windows 0.4.4 已有用户升级 Harness 后可用的反馈；0.5.0 已重新构建，尚未完成本次 Windows 和 Intel Mac 实机验收。远程 CI 结果请查看 Actions。

当前安装器未进行开发者签名或 Apple 公证。仅支持官方 DeepSeek 余额；API 余额属于 Key 所属账户，并非单个 Key 额度。API 模式需将插件的 `apiKeyEnv` 配置为模型使用的同一凭据引用。

代码采用 MIT 许可证，基于 ECHOUniverse/dsh-balance 并保留版权声明。本项目为社区项目，与 DeepSeek 没有隶属或背书关系。
