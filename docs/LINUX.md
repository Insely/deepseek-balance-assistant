# Linux 版安装说明（0.6.0 试用版）

提供 **Linux x86_64** 的 AppImage 和 tar.gz 两种图形安装器。普通用户无需另外安装 Node.js。

## 使用前提

这是余额插件的安装器，不包含 DeepSeek Harness 本体。上游当前的桌面正式打包目标只有 macOS 和 Windows；Linux 包面向**已经具备兼容 Harness 桌面运行时**的自建或社区发行版。

上游打包目标见 [package-target.ts](https://github.com/deepseek-ai/deepseek-harness/blob/master/apps/desktop/scripts/package-target.ts)。兼容范围仍为 `>=0.2.2-rc.5 <0.3.0-0`，不绕过 Harness 的插件版本检查。

支持如下资源布局，且必须包含导出 `runDesktopCli` 的桌面插件管理器：

```text
Harness安装目录/
  deepseek-harness             # 或 deepseek / DeepSeek Harness / AppRun
  resources/
    app.asar                  # 或 app/dsh/ 解包布局
    runtime/
```

`app.asar` 或 `app` 中需包含 `dsh/node_modules/@deepseek-ai/dsh-desktop-host/lib/cli.js`。如果你的 Linux 版本没有这些桌面运行时文件，图形安装器无法管理它。

## 运行 AppImage

先打开一次兼容的 Harness，完成 desktop profile 初始化，然后完整退出。把安装器放到可执行的本地目录：

```sh
chmod +x Model-Balance-0.6.0-linux-x86_64.AppImage
./Model-Balance-0.6.0-linux-x86_64.AppImage
```

AppImage 依赖发行版的 FUSE 支持。如果提示 FUSE 缺失，优先用下方 tar.gz 解压版。也可以在空目录中解开**余额安装器**，再运行 AppRun：

```sh
./Model-Balance-0.6.0-linux-x86_64.AppImage --appimage-extract
./squashfs-root/AppRun
```

解压安装器解决的是 FUSE 问题，不能代替安装 Harness 本体。

## 运行 tar.gz 解压版

将 `Model-Balance-0.6.0-linux-x64.tar.gz` 解压到一个新目录，在文件管理器中双击 `deepseek-balance-installer`，或在终端运行该文件。保留整个解压目录一起使用，不要只移动单个可执行文件。桌面环境应已安装 Electron 所需的 GTK、NSS、音频等系统运行库。

如果启动报 Chromium sandbox 权限错误，按当前发行版的 Electron/AppImage sandbox 配置处理。安装器默认保留 sandbox，不要求以 root 运行，也不默认关闭 sandbox。纯服务器没有图形桌面时不能直接显示本安装界面。

## 自动扫描与手动选择

扫描来源包括：

- `DSH_DESKTOP_DIR` 显式位置、常用 `/opt` 和用户 Applications 目录。
- XDG `applications` 目录中的 `.desktop` 文件；只读取并解析，不执行其中的命令。
- `PATH` 中的 Harness 启动文件，支持 `/usr/bin` 指向真实安装位置的符号链接。
- `/proc/PID/exe` 中可访问的运行文件；不读取进程参数或环境变量。
- 有深度与数量上限的目录扫描，不全盘递归，也不跟随目录链接。

未找到时点击「手动选择」，选择**Harness 解压后的安装目录**。若 Harness 本体是 AppImage，请先使用它的 `--appimage-extract` 解到长期保留的位置，再选择那个 `squashfs-root` 目录。安装器不把运行中 AppImage 的临时挂载目录当作稳定安装位置。

也可以显式启动：

```sh
DSH_DESKTOP_DIR="$HOME/Applications/deepseek-harness" ./Model-Balance-0.6.0-linux-x86_64.AppImage
```

## 安装、更新和卸载

确认识别到正确的 Harness 位置后点击「安装插件」。安装完成后点击「打开 Harness」或自行启动。插件归档保存在用户的 `~/.dsh/plugin-installers/model-balance/artifacts/`，安装器关闭后仍可使用。`DSH_HOME` 自定义目录同样受支持。

更新和卸载使用同一安装器，操作前完整退出 Harness。沿用现有 pnpm 缓存库和旧源码链接迁移逻辑，不改系统 PATH、系统插件目录或保存的密钥。

## 只有 dsh 命令行时

仅有 `dsh` CLI 并不等于有上述 Desktop 运行时，图形安装器不会自动为它创建 Desktop。纯终端也没有本插件展示余额所需的侧边栏。

若你运行的是带 Web UI 的 dsh，可在符合版本范围的目标环境中，用其自己的插件管理器将 `local-dsh-balance-0.6.0.tgz` 加入实际使用的 profile：

```sh
dsh plugin --profile YOUR_PROFILE add file:/绝对路径/local-dsh-balance-0.6.0.tgz
```

把 `YOUR_PROFILE` 替换成实际 profile，不要猜测或直接覆盖日常配置。Web UI 的端到端兼容性仍待验证。

## 开发构建与验证范围

```sh
pnpm install --frozen-lockfile --ignore-scripts
node scripts/verify.mjs
cd installer
npm ci --ignore-scripts
node node_modules/electron/install.js
npm run prepare:payload
npm run dist:linux
```

`installer/test-linux-gui.cjs` 在 Linux 的 Xvfb 下验证真实 Electron 窗口、按钮和子进程，使用隔离的模拟 Harness，不接触用户账户。CI 中的 `--no-sandbox` 仅用于这项受控测试，不写入交付安装器。

Linux 路径、XDG、进程扫描、符号链接、解包布局和 AppImage 环境隔离已有回归测试。交叉构建、模拟 Harness 测试与真实 Linux Harness 的端到端余额验证是不同层级，不能相互替代。真实发行版运行结果需另行记录。
