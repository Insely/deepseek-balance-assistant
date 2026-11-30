# 创建 GitHub 仓库与首次发布

当前开发版本：**0.6.0（Linux 试用版）**。Windows / Mac 已有发布版为 0.5.0。本目录包含插件、图形安装器、测试、素材和 GitHub Actions 配置。

普通用户请使用 [README 中的图形安装方式](README.md)。下面面向仓库维护者。

## 1. 使用干净的源码压缩包

解压 `deepseek-model-balance-0.6.0-github.zip`，进入其中的源码目录。该压缩包不包含 `.git`、开发依赖、个人配置或安装器二进制文件。

请在新解压目录初始化仓库。原开发目录可能保留上游 Git 远程，不应直接向该远程推送。

## 2. 新建自己的公开仓库

在 GitHub 新建公开仓库，建议名称 `deepseek-balance-assistant`。不要勾选自动创建 README、许可证或 `.gitignore`，这些文件已经包含在源码里。

建议仓库简介：

> 跟随当前模型来源的 DeepSeek Harness 余额助手，支持账号 / 官方 API Key 余额及 Windows、macOS 图形安装。

可用 Topics：`deepseek`、`deepseek-harness`、`plugin`、`balance`、`electron`。

在新解压的源码目录执行下列命令。把远程地址中的 `YOUR_NAME` 和仓库名称替换成你自己的：

```sh
git init -b main
git add .
git status --short
git commit -m "Initial release: DeepSeek Balance Assistant 0.5.0"
git remote add origin https://github.com/YOUR_NAME/deepseek-balance-assistant.git
git push -u origin main
```

不要把占位地址当成实际地址。提交前确认 `.github/` 已包含，安装包和 `node_modules/` 未包含。源码中的 `lib/client.js` 属于构建产物，Git 默认忽略；CI 会自行重建。压缩包额外保留该文件方便本地使用。

本项目保持 `private: true`，用于防止误发布 npm，不影响公开 GitHub 仓库或使用 MIT 许可证。源码包名保持 `@local/dsh-balance`，无需为了开源重命名内部组件。

## 3. 检查 Actions

推送后打开仓库的 **Actions → Verify**，等待 Windows、macOS、Linux 的 Node.js 22/24 作业完成。本地测试通过不能替代远程 CI。

**Build graphical installers** 支持手动运行，也会在推送 `v*` 标签时构建。它上传工作流产物，不会自动创建或公开 GitHub Release。Action 引用已固定到核对过的版本提交。

## 4. 创建 0.6.0 Linux 试用版 Release

创建指向已验证提交的 `v0.6.0` 标签和 Release。标题可用：

> DeepSeek 余额助手 v0.6.0 · Linux 试用版

正文可直接使用 [发布说明](docs/RELEASE_0.6.0.md)。把以下文件作为 Release 附件上传：

- `Model-Balance-0.6.0-linux-x86_64.AppImage`
- `Model-Balance-0.6.0-linux-x64.tar.gz`
- `local-dsh-balance-0.6.0.tgz`
- `deepseek-model-balance-0.6.0-github.zip`
- `SHA256SUMS.txt`

Windows / Mac 用户仍可从 v0.5.0 下载对应安装器。本次发布的 Linux 适配边界见 docs/LINUX.md。

安装器文件较大，应放在 Releases，**不要放进源码仓库或普通 Git 提交**。源码仓库无需配置 Git LFS。

## 5. 保留来源与验证说明

保留 [LICENSE](LICENSE)、[NOTICE.md](NOTICE.md) 和 [素材来源说明](docs/BRANDING.md)。说明中已区分本地实测、用户反馈与待验证平台，不要将它们统一写成“全部平台实测通过”。

仓库创建后可补充 `package.json` 的 repository/homepage/bugs 地址。没有写入虚构账号、邮箱或仓库链接。安全问题的私密报告方式见 [SECURITY.md](SECURITY.md)。
