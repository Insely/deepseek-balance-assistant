# Windows 安装与验证

适配目标是 **DeepSeek 官方 Harness Windows 桌面版**，其资源布局为
`<安装目录>\resources\app.asar\dsh`。官方桌面版的插件 CLI 使用应用自带的
Electron 和 pnpm，不能用不匹配的全局 `dsh` 管理 desktop profile。

参见[官方桌面版说明](https://github.com/deepseek-ai/deepseek-harness/blob/master/apps/desktop/README.md)。

## 当前验证范围

Windows 路径解析、安装程序构造和中文/空格/`&`/`%`/`!` 参数传递已有自动测试。
仓库配置了 `windows-latest` 的 Node 22/24 CI 和 PowerShell 安装前检查。
用户已确认 0.4.4 在升级 Harness 后可使用。0.5.0 已重新构建并核对 EXE 中的版本、图标和归档；本次开发机器是 macOS，**尚未完成 0.5.0 的 Windows 实机验收，也未运行远程 CI**。
路径模拟、安装前检查和交叉构建不等于完整 Windows 实机测试。

## 图形安装（推荐）

从仓库 Releases 下载 `Model-Balance-0.5.0-win-x64.exe`。Harness 需满足 `>=0.2.2-rc.5 <0.3.0-0`，先打开一次并完整退出，再双击 EXE，确认扫描到的应用后点击「安装插件」。安装完成重新打开 Harness。

普通用户不需要安装 Node.js、pnpm 或保留源码目录。已安装时可更新或卸载，失败时点击「复制错误详情」。自动扫描支持注册表、运行中程序、快捷方式和有边界的目录搜索，自定义位置也可手动选择。详见 [问题排查](TROUBLESHOOTING.md)。

以下内容用于开发者从源码链接安装。

## 安装前

1. 安装官方 Harness Desktop，至少启动一次，完成 desktop profile 初始化。
2. 从应用菜单选择完整退出；只关闭窗口可能仍在后台运行。
3. 将本项目解压到长期保留的本地目录，例如 `D:\Tools\deepseek-model-balance`。
4. 安装支持的 Node.js（`^22.19.0 || >=24`）和 pnpm 11.25.0，用于源码构建和安装脚本。
5. 在项目目录打开 PowerShell。保持普通用户权限，不需要修改系统 PATH 或执行策略。

## 推荐方式：Node 安装入口

```powershell
pnpm install --frozen-lockfile --ignore-scripts
node scripts/verify.mjs
node scripts/desktop-install.mjs --check
node scripts/desktop-install.mjs --install
```

`--check` 只检测安装布局并展示命令计划，不启动应用、不安装插件、不读凭据。
安装时脚本将完整参数数组交给原生 EXE，避免经过 `cmd.exe` 展开特殊字符。
它临时为子进程设置 Electron Node 模式，使用应用原有的官方 CLI 操作插件。
不会自行重写 profile，也不会杀掉运行中的 Harness；应用的锁检查仍然有效。

自动检测会检查当前用户的 `%LOCALAPPDATA%\Programs\DeepSeek Harness` 和
系统 `%ProgramFiles%\DeepSeek Harness` 等目录。自定义位置请明确指定：

```powershell
node scripts/desktop-install.mjs --check --harness-dir 'D:\软件目录\DeepSeek Harness'
node scripts/desktop-install.mjs --install --harness-dir 'D:\软件目录\DeepSeek Harness'
```

也可用 `--harness-exe 'D:\软件目录\DeepSeek Harness\DeepSeek Harness.exe'`。
完成后重新打开 Harness。本节的源码安装采用本地目录链接，**不要移动或删除源码目录**；图形安装不受此限制。

## 可选的 PowerShell 包装入口

如果你的现有 PowerShell 策略允许执行本地脚本：

```powershell
.\scripts\install-windows.ps1 -CheckOnly
.\scripts\install-windows.ps1
# 自定义安装目录
.\scripts\install-windows.ps1 -HarnessDirectory 'D:\Apps\DeepSeek Harness'
```

如果 `.ps1` 被执行策略阻止，直接使用上面的 Node 命令即可，不需要降低执行策略。
脚本本身不修改执行策略，也不请求管理员权限。

## 额外验证与卸载

在同一安装位置执行运行时烟雾检查（使用假密钥和模拟网络）：

```powershell
node scripts/desktop-install.mjs --runtime-test
```

卸载前完整退出 Harness：

```powershell
node scripts/desktop-install.mjs --uninstall
```

自定义目录在所有命令后追加相同的 `--harness-dir`。卸载不会删除密钥、账户或会话。

## Windows 实机验收

- 安装脚本正常退出，插件管理页显示组件运行中。
- 选 DeepSeek 账号模型显示账号余额，选官方 API 模型显示对应 Key 的账户余额。
- 中文/空格目录安装成功；不要在未验证的网络共享目录测试日常使用的 profile。
- 切换来源时旧金额立即消失，慢请求返回后不会串账户。
- 配置页正常，重启和卸载/重新安装不破坏已有账户配置。

## English summary

Use the official Windows Desktop app. Launch it once, fully exit, then run the Node commands
above from a persistent local source directory. Pass `--harness-dir` for custom installs.
The installer invokes the native Electron executable with an argument array and `shell: false`;
it does not rely on cmd quoting, modify execution policy/PATH, or read credentials.
For end users, use the EXE from Releases; no Node.js setup or source folder is required.
The user confirmed 0.4.4 after upgrading Harness. Windows CI is configured, but 0.5.0 native acceptance and hosted CI remain pending in this development environment.
