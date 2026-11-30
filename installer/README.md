# 图形安装器

面向 DeepSeek Harness 余额插件的独立安装工具，版本与插件保持一致。
这是社区工具，不是 Harness 本体，也不是 DeepSeek 官方安装器。

0.5.0 使用统一的鲸鱼女仆封面和头像。图片均随包保存，安装界面不会加载远程图片。
素材原稿、缩略图和提示词见 [品牌素材说明](../docs/BRANDING.md)。

## Linux 试用版

0.6.0 提供 Linux x86_64 AppImage 和 tar.gz。目标为具备完整兼容 Desktop 运行时的自建/社区发行版；不包含 Harness 本体，也不将纯 dsh CLI 当作 Desktop。参见 [Linux 安装说明](../docs/LINUX.md)。运行 `npm run dist:linux` 构建。

## 用户安装

1. 先安装官方 DeepSeek Harness，至少打开一次完成初始化，再从菜单彻底退出。
2. Windows：双击 `Model-Balance-版本-win-x64.exe`。
   macOS：打开对应芯片的 DMG，再双击里面的 `双击运行安装器`。无需拖动图标。
3. 安装器自动扫描 Harness，找到后点击「安装插件」；已安装时可更新或重新安装。
   多个安装会列出位置，默认优先使用正在运行的 Windows 安装。
   找不到时先打开 Harness，再点击「重新扫描」，无需先手动填写路径。
4. 显示安装完成后，打开 Harness。现在可以关闭安装器并弹出 DMG。

不需要自行安装 Node.js、pnpm 或输入终端命令。首次安装仍可能需要联网下载插件的共享依赖。
本地生成的分发包尚未进行开发者证书签名或 Apple 公证，系统可能显示来源验证提示。
Windows EXE 是直接打开安装界面的单文件程序，不另外安装一个常驻后台程序。

## 自动扫描范围

- Windows：当前用户及系统安装注册表、32 位注册表视图、App Paths、正在运行的 DeepSeek 程序路径、开始菜单和桌面快捷方式。
- Windows：常见安装目录、下载/桌面，以及本地固定磁盘的 Apps、Programs、Tools、Software 等目录，进行有深度和数量上限的补充搜索。
- macOS：Spotlight 按 Harness bundle ID 和应用名称查找，支持改名或放在自定义位置的应用；补充检查 Applications、Downloads、Desktop 等目录。
- 只接受带有 Harness 运行时的安装，忽略陈旧注册表项、无权限目录及无关的同名 Electron 应用。
- 不做全盘无限递归搜索，不跟随目录链接，不扫描网络共享。未登记且放在任意深层目录的便携版，可能仍需先启动或手动选择。
- 扫描在后台进行；安装时会禁用重扫和位置切换，避免更改操作目标。
- `DSH_DESKTOP_DIR` 仍可优先指定位置；旧指定目录失效时继续搜索其他安装。

## 安装位置与卸载

- 通过官方 CLI 管理当前用户的 `desktop` profile，默认 `~/.dsh/profiles/desktop/`。
- 插件安装包复制到 `~/.dsh/plugin-installers/model-balance/artifacts/`，校验 SHA-256 后再安装。
- 支持 Harness 的 `DSH_HOME` 覆盖；界面中的「安装信息」显示实际保存位置。
- 使用 `file:` 包依赖，不引用 DMG、临时解压目录或源码目录。
- 卸载按钮仅移除此插件的依赖与 bundle；已保存的安装包保留，便于再次安装。
- 不结束正在运行的 Harness 任务。应用仍占用 profile 时，由官方 CLI 拒绝操作。
- 安装器只读取 package.json 元数据，不打开凭据文件，不要求输入 API Key。
- 0.4.2 会读取已有 node_modules/.modules.yaml 中的缓存库位置并沿用，兼容 JSON 和旧 YAML 格式；不更改全局 pnpm 配置。
- 旧 link: 源码安装会通过官方 CLI 移除此插件再安装归档，避免 pnpm 保留旧链接；新安装失败时尝试恢复原链接。
- 共享 schema 从 Harness 运行时解析，不依赖旧源码目录的开发依赖，兼容 autoInstallPeers: false 的桌面配置。
- 安装失败时在按钮上方直接显示具体错误，完整输出仍在「安装信息」中。
- Windows 0.4.3 使用专用的图形安装入口，调用官方导出的 Desktop CLI；不执行终端专用的控制台中断注册。
- 同一入口用于安装、卸载和旧链接恢复，继续沿用已有缓存库，不需要额外安装 Node.js 或 pnpm。
- Windows 的 BOM 配置、中文输出及特殊字符路径已增加兼容处理。失败后点击「复制错误详情」，可复制版本、平台、退出码和经过敏感值脱敏的输出。
- 0.4.4 同时兼容 `runDesktopCli(supportDir)` 和旧版 `runDesktopCli(runtimeDir, supportDir)`。修复 0.4.3 在双参数版本中缺少第二条路径导致的 `ERR_INVALID_ARG_TYPE`。
- 参数签名在操作前识别，所有路径按实际安装目录构造；不会在安装失败后换一种参数重跑操作。

## 从源码构建

要求 Node.js 24、pnpm 11.25.0；签名/公证需自行提供相应证书。
在仓库根目录：

```sh
pnpm install --frozen-lockfile --ignore-scripts
node scripts/verify.mjs
cd installer
npm ci --ignore-scripts
node node_modules/electron/install.js
npm run prepare:payload
npm start
```

打包命令：

```sh
# macOS 上生成 Apple Silicon 和 Intel 两种 DMG
npm run dist:mac
# 生成 Windows x64 单文件 EXE
npm run dist:win
```

产物在 `installer/dist/`。`payload/` 是构建时生成的归档与校验清单，无需提交到 Git。
Windows 源码构建请通过 `npm run prepare:payload` 调用，避免 `.cmd` 的路径转义问题。
`.github/workflows/installer.yml` 提供原生平台构建和上传工作流产物的配置，不自动发布 GitHub Release。

原生界面验收脚本 `smoke-gui.cjs` 仅用于开发，不随成品应用分发。
必须指定隔离的 `DSH_HOME`、`BALANCE_QA_USER_DATA` 和 `BALANCE_QA_OUTPUT`，并先在该临时 home 建立空的 desktop profile。
它会真实安装和卸载插件；不要将它指向日常配置。

## 分发前检查

已在 macOS Apple Silicon 上验证真实按钮安装/卸载、界面截图和隔离 profile 的持久安装。
0.4.2 额外复现并修复了现有配置中的 ERR_PNPM_UNEXPECTED_STORE，并验证旧源码链接升级后插件不再引用源码目录。
0.4.3 的新入口已通过实际 Harness 导出接口的隔离安装/迁移/卸载测试；测试主机为 macOS。
Windows 原生无控制台 Electron 测试脚本为 `test-windows-gui.cjs`，已接入安装器构建工作流，尚未在本次环境执行。
该脚本在 0.4.4 同时覆盖单参数与双参数接口；可移植回归测试会先复现旧调用的缺参异常，再验证修复。
Windows 与 Intel Mac 产物可以构建，但需要各自实机验收；交叉构建不能代替实测。
公开分发前建议配置签名与公证；当前 `mac.identity: null`、`win.signExecutable: false` 明确生成未签名开发产物。
构建依赖中受影响的 minimatch 7–10 已覆盖至 11.0.1，以修复已知构建时拒绝服务问题；旧 API 使用者仍保留 3.x。
