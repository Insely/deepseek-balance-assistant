# Validation status — 0.6.0

## Linux adaptation — 2026-11-30

- 148 automated tests pass locally on macOS, with one Windows-only test skipped. Includes Linux XDG/proc discovery, quoted launcher paths, PATH symlinks, AppRun, packed/unpacked runtime layouts and installer AppImage environment isolation.
- Linux x86_64 AppImage and tar.gz were cross-built and inspected: ELF architecture, executable permissions, desktop identity, code and SHA-256-verified embedded archive match the sources. The Electron runtime matched the official npm-distributed SHA-256. An Xvfb-based native Electron test uses an isolated simulated Harness to check real window/buttons, child execution, exported CLI, permanent archive and uninstall. Linux Node.js 22/24 and Windows Node.js 22/24 passed on functional commit 2977520 in run 46456210812. The Linux Node.js 24 native Electron/Xvfb GUI step passed against the isolated simulated Harness. macOS was verified locally; latest hosted macOS jobs were queued at packaging time. The GUI test waits for the final asynchronous profile-state render before checking installed version.
- No real Linux community Harness distribution or account/key balance end-to-end test has been performed here. The official upstream packaging script currently lists Mac/Windows targets only. See [LINUX.md](LINUX.md).

The sections below record the previous 0.5.0 baseline.


## Public repository preparation — 2026-11-27

- Clean source ZIP extracted into an isolated directory; frozen offline dependency install, type checks, 135 tests, client build, render/lifecycle smoke checks and npm package dry-run pass. One Windows-only test is skipped on macOS.
- Both GitHub workflow files and both issue forms parse as YAML; the four Action references were checked against their official repositories and pinned to the corresponding version revisions. Hosted execution remains pending.
- Local Markdown links resolve. Source archive includes hidden `.github` configuration, a per-file checksum manifest and the compiled client, with no Git history, dependency directories, installer binaries or temporary data.
- Source text scanned for personal absolute paths, long API-key patterns and private-key material; original MIT license retained. Installer binaries are excluded from ordinary source commits and documented as Release attachments.

## Branding release

- Updated local artwork for the project cover, plugin avatar, installer header, Windows ICO and macOS ICNS; no remote artwork requests or fixed demo balance amounts.
- Type checks, 135 tests, client build and lifecycle/render smoke checks pass; the Windows-only PowerShell test is skipped on this Mac.
- Native macOS UI acceptance passes with the final artwork: auto-scan, installation of 0.5.0, uninstall and error-details copying, using an isolated profile. The final default window shows the main actions without scrolling.
- Previous Windows 0.4.4 behavior was confirmed by the user after upgrading Harness. This artwork release is cross-built for Windows x64 and Intel Mac; those executables were not run on target hardware here.
- Artwork prompts, master files and thumbnail regeneration are included; see [BRANDING.md](BRANDING.md).

## Completed locally

- macOS: offline type checks, 135 passing tests, client build and render/lifecycle smoke tests. One Windows-only PowerShell integration test is skipped locally.
- Reported Windows missing-path error reproduced using the older two-parameter interface, for both ASAR and unpacked CLI layouts; the new adapter supplies both paths correctly.
- Single-parameter interface retained and verified against the installed real Harness CLI in read-only help mode. Unknown parameter signatures rejected before invoking operations.
- Real Harness exported-CLI bridge: custom-store conflict reproduction, old source-link migration, archive installation and uninstall in an isolated profile.
- Windows argument/BOM/UNC-store/rollback cases, split Chinese output, diagnostic redaction and official export invocation exercised by portable tests.
- Error-copy UI/IPC exercised with a real process-start failure in an isolated profile; test intercepts clipboard writes to preserve user clipboard contents.
- Copied real-profile metadata reproduces ERR_PNPM_UNEXPECTED_STORE. The fix reuses the existing store, migrates the old source link, loads Config without local dev dependencies, and uninstalls successfully.
- Actual macOS desktop profile backed up and migrated to the independent 0.4.2 package successfully.
- Finder-style LaunchServices launch tested against an isolated copy of existing profile metadata.
- Automatic discovery against the installed macOS Harness; registry/custom-drive/shortcut/renamed-app/permission and bounded-search logic verified with fixtures.
- Native macOS installer UI: detection, Install click, success state, confirmed Uninstall click and disabled uninstall after removal, using an isolated profile.
- Real Harness CLI file-package install/uninstall in a temporary desktop profile, including Unicode and ampersands in its path.
- SHA-256 checked permanent archive remains readable after removal of the temporary installation medium.
- DMG uses a plain background and a single app named “双击运行安装器.app”; no template drag arrow or Applications shortcut.
- macOS arm64/x64 DMG and Windows x64 portable EXE packaging; field-tested UI is currently macOS arm64 only.
- Windows path logic exercised with drive-letter paths, UNC, Chinese text, spaces and shell metacharacters.
- Desktop preflight tested against the installed macOS Harness layout.
- Native installer invocation tested against the real Harness executable in runtime-test mode.
- Actual Host/Gateway/Client service injection regression passed using fake credentials and simulated requests.
- Clean source extraction, frozen-lockfile install and offline verification are checked before delivery.
- Release archive excludes .git, node_modules, credentials, .env and personal account data.

## Prepared, not yet executed on the target host

- Windows/macOS/Linux GitHub Actions matrix with Node 22 and 24.
- Windows PowerShell installer preflight against a temporary fixture.
- 0.5.0 Windows Harness installation and UI balance switching on target hardware (0.4.4 has user-reported success).
- Intel Mac installer UI, developer signing and Apple notarization.
- Native installer build workflow on GitHub.
- The real read-only PowerShell system-discovery query, prepared as a Windows-only test.
- Windows console-free Electron acceptance, prepared in installer/test-windows-gui.cjs and the installer workflow.

The current development host is macOS. Passing the Windows path tests locally is not equivalent
to executing the actual Windows app. Run the Windows CI and docs/WINDOWS.md acceptance list
before advertising Windows as fully field-tested.
