# DeepSeek 余额助手 v0.6.0 · Linux 试用版

新增 Linux x86_64 图形安装器：

- `Model-Balance-0.6.0-linux-x86_64.AppImage`
- `Model-Balance-0.6.0-linux-x64.tar.gz`
- `local-dsh-balance-0.6.0.tgz`：插件归档，供适配的 dsh 插件管理器使用。
- `deepseek-model-balance-0.6.0-github.zip`：完整源码。

AppImage 先执行 `chmod +x`；没有 FUSE 时可用 tar.gz 解压版。安装器自动扫描 XDG 桌面入口、PATH 链接、可访问的运行程序和常见目录，支持手动选择 Harness 解压目录、安装、更新及卸载。

本包不包含 Harness 本体。上游当前正式打包目标只有 Mac / Windows；Linux 支持面向兼容的自建/社区桌面运行时，且需要完整的 Desktop 插件管理接口。直接安装的纯终端 dsh 没有侧边栏，也不能由本图形安装器管理成 Desktop。

Harness 范围保持 `>=0.2.2-rc.5 <0.3.0-0`，没有放宽版本检查。已有 Windows / Mac 用户可继续使用 v0.5.0 发布附件。

148 项本地测试通过；Linux Node 22/24、Windows Node 22/24 CI 回归及 Linux 原生 Electron 安装/卸载验收通过。图形测试使用隔离的模拟 Harness，真实社区发行版的余额读取与切换仍需实机验证。详细限制与安装步骤见 `docs/LINUX.md`；验收状态见 `docs/VALIDATION.md`。

本发布附件不进行开发者签名。校验值见 `SHA256SUMS.txt`。
