# Changelog

## 0.6.0 — 2026-11-30

- Add experimental Linux x86_64 AppImage and tar.gz installer targets for compatible Harness Desktop runtimes. Upstream currently ships only Mac/Windows desktop targets.
- Discover Linux installs through XDG desktop entries, PATH links, read-only proc executable links and bounded folder scanning; support extracted AppRun and resources/app/dsh layouts.
- Use the exported GUI CLI bridge on Linux, reuse existing profile stores, and isolate installer AppImage environment variables from Harness children.
- Launch Harness directly on Linux and allow selecting its extracted installation directory.
- Add Linux regression tests, native Electron GUI acceptance against an isolated simulated Harness, CI steps and a Linux usage guide. Real community distributions require separate end-to-end validation.

## 0.5.0 — 2026-11-27

- Introduce coordinated whale-maid artwork inspired by the maintainer’s reference: project cover, plugin avatar and installer header.
- Replace Windows ICO and macOS ICNS artwork; embed local thumbnails for offline plugin display.
- Rebuild both Mac architectures and Windows with the same plugin version. Installation and balance-routing behavior are unchanged.
- Prepare public repository documentation, bilingual installation guidance, troubleshooting, issue/PR templates and first-release notes. Pin verified GitHub Action revisions and exclude installer binaries from source commits.

## 0.4.4 — 2026-11-27

- Fix the reported Windows ERR_INVALID_ARG_TYPE in runDesktopCli: older builds require both runtimeDir and supportDir, whereas 0.4.3 only supplied one path.
- Select the supported one- or two-parameter CLI signature before invoking an operation; do not retry a possibly partial operation.
- Derive the older runtime root from the installed CLI location for both app.asar/dsh and app/dsh layouts.
- Add regression fixtures that reproduce the missing-path exception and verify both signatures. Reject unknown signatures before invoking package operations.

## 0.4.3 — 2026-11-27

- Use a Windows GUI runtime bridge that imports the official Desktop CLI export without executing terminal-only signal setup.
- Preserve existing store selection and source-link migration through every bridged install/uninstall/rollback call.
- Accept Windows UTF-8 BOM metadata and YAML store-path comments; retain literal Unicode and special-character paths.
- Decode split UTF-8 child output correctly and retain process-start error codes.
- Add a redacted Copy error details action with installer version, platform and exit status.
- Add bridge, Windows path and diagnostic regression tests, plus a Windows-native console-free Electron acceptance step for hosted CI.
- Native Windows execution remains pending; local bridge compatibility was verified with real Harness CLI operations on macOS in isolated profiles.

## 0.4.2 — 2026-11-27

- Reuse the existing profile's pnpm store for install and uninstall, including JSON-formatted .modules.yaml metadata.
- Migrate old source-linked installs through the official CLI and attempt to restore the previous link if installation fails.
- Resolve the shared schema library from Harness, so profiles with autoInstallPeers disabled load the independently installed package.
- Always request readable CLI output and display the concrete error above the installation buttons.
- Remove the DMG template's drag arrow; show one app explicitly named “双击运行安装器”.
- Add migration/rollback/store regression coverage; reproduce and fix the actual macOS profile's store mismatch.

## 0.4.1 — 2026-11-26

- Automatically discover Windows installs through running executables, registry entries, App Paths and shortcuts, including custom drives.
- Find renamed/custom-location macOS apps through Spotlight and the Harness bundle identifier.
- Add bounded directory fallback scanning, runtime validation, deduplication, background progress and a rescan button.
- List multiple detected installations without requiring users to enter paths.
- Add discovery regression tests and a Windows-native PowerShell query test for CI.
- Windows system queries and UI still require Windows-host execution; local validation ran on macOS.

## 0.4.0 — 2026-11-26

- Add a minimal graphical installer with automatic detection, location picker, update/reinstall and uninstall.
- Build macOS Apple Silicon/Intel DMGs and a Windows x64 single-file EXE.
- Verify and retain a content-addressed plugin archive before invoking the official Harness CLI.
- Avoid terminal, external Node.js and temporary-medium dependencies for end users.
- Limit renderer privileges, IPC actions and navigation; keep credentials outside the installer.
- Add 12 automated installer tests and native macOS isolated install/uninstall GUI acceptance.
- Add a native-platform artifact workflow. Windows/Intel Mac field testing and signing/notarization remain pending.

## 0.3.0 — 2026-11-26

- Add explicit Windows path rules for drive letters and UNC locations.
- Add native Desktop install, uninstall, preflight and runtime-smoke commands.
- Discover per-user/system Windows installs and accept custom installation paths.
- Invoke Electron with argument arrays rather than a shell or cmd wrapper.
- Add PowerShell entry and Windows filesystem/installer fixture tests.
- Extend CI to Windows, macOS and Linux on Node 22/24.
- Add Windows instructions and a GitHub upload quick-start.
- Windows actual-Harness UI and hosted CI remain unverified until run on Windows/GitHub.

## 0.2.1 — 2026-11-26

- Resolve Host dependencies from the running Harness; support a runtime-root override.
- Cancel stale UI waits on source, credential and lifecycle changes; clear amounts on errors.
- Translate fixed errors instead of showing arbitrary Remote messages.
- Add credential-reference settings, response limits and exact total validation.
- Scope footer styling and hide unrelated provider destinations.
- Rebind restored sessions even when their identity string is unchanged.
- Add offline verification, CI, bilingual docs and release guidance.

## 0.2.0

- Follow the current session provider and switch between account and API-key balances.
- Label each source and suppress unrelated balances for unsupported providers.

## 0.1.2

- Add API-key reads through a Host service and explicitly inject the Client namespace.

Earlier code and copyright originate in ECHOUniverse/dsh-balance.
