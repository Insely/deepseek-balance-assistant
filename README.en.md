# DeepSeek Balance Assistant

![DeepSeek Balance Assistant](assets/brand/readme-cover-transparent.png)

**See the balance for the model provider you select.** A community balance plugin for DeepSeek Harness.

[简体中文](README.md) · [Changelog](CHANGELOG.md) · [Contributing](CONTRIBUTING.md) · [Security](SECURITY.md)

## Install

Download installers from **Releases**. Windows/Mac currently use **0.5.0**; **0.6.0** adds an experimental Linux x86_64 installer. Read the [Linux guide](docs/LINUX.md) first.

| Platform | Asset |
| --- | --- |
| Windows x64 | `Model-Balance-0.5.0-win-x64.exe` |
| Mac · Apple Silicon | `Model-Balance-0.5.0-mac-arm64.dmg` |
| Mac · Intel | `Model-Balance-0.5.0-mac-x64.dmg` |
| Linux x86_64 · experimental | `Model-Balance-0.6.0-linux-x86_64.AppImage` / `Model-Balance-0.6.0-linux-x64.tar.gz` |

1. Launch official DeepSeek Harness once to initialize it, then fully quit the app.
2. Open the EXE, or open the DMG and double-click the app named `双击运行安装器`. No drag-and-drop step is needed.
3. The installer finds Harness automatically. Click Install, then reopen Harness.

No separate Node.js or terminal setup is required. Updating and uninstalling use the same installer. You can rescan or select a custom app location. Closing the installer or ejecting the DMG does not affect the installed plugin. Initial installation may download shared dependencies. Current builds are unsigned and not notarized.

<details>
<summary>Installer preview</summary>

![Installer](docs/installer.png)

</details>

## Behavior

| Selected provider | Balance source |
| --- | --- |
| DeepSeek account | The signed-in Harness account, including granted credits |
| DeepSeek official API | The account belonging to the plugin's configured API credential reference |
| Other provider | Unsupported; no unrelated balance is shown |
| No selected model | A model-selection prompt |

Refresh manually, on turn completion, on window focus, or through polling while visible. Source changes clear old values; late responses cannot overwrite a newer source. The plugin shows paid/granted balances and update time, supports multiple currencies, and offers CNY warning thresholds and Chinese/English UI.

Balances are account-wide, not individual-key quotas or session spending.

## Settings

Open **Plugins → DeepSeek Balance Assistant → Configuration**.

| Setting | Default | Purpose |
| --- | --- | --- |
| `apiKeyEnv` | `DEEPSEEK_API_KEY` | A Harness credential reference, never the key itself |
| `pollingEnabled` | `true` | Poll while the page is visible |
| `pollingIntervalMs` | `60000` | Interval from 15000 to 600000 ms |
| `warnThresholdCny` | `10` | Orange warning below this CNY balance |
| `dangerThresholdCny` | `1` | Red warning; must be below the warning threshold |

Match `apiKeyEnv` to the credential reference used by your official API model. The selected provider chooses account/API mode; API mode uses this configured reference rather than inspecting arbitrary provider credentials. Do not paste a raw `sk-…` key into this field.

Only official DeepSeek account/API sources are supported. Usage/top-up links open the browser's signed-in account, which may differ from the API-key account.

## Compatibility

Declared Harness range: `>=0.2.2-rc.5 <0.3.0-0`. The `0.3` series is not declared compatible.

- Apple Silicon Mac: verified with Harness Desktop `0.2.2-rc.5`; 0.5.0 GUI scan, install, uninstall and error-copy acceptance passed.
- Windows x64: the user confirmed 0.4.4 works after a Harness upgrade. The 0.5.0 package is rebuilt but has not been executed on Windows in this development environment.
- Intel Mac: DMG built and checked; native UI acceptance remains pending. Linux installation support targets compatible community/self-built Desktop runtimes; real Harness balance end-to-end verification remains pending. Web is also unverified.

This plugin uses internal Harness interfaces. A declared range does not certify every version; interface changes may require adaptation. See [validation status](docs/VALIDATION.md).

## Privacy

Credentials stay in the Host and are sent only to the fixed official balance endpoint, with redirects disabled. Account mode uses the Harness account service. The Client receives balances and fixed errors only. No balance persistence, credential logs, browser-cookie access or telemetry. See [SECURITY.md](SECURITY.md); redact logs before reporting issues.

## Development

Use Node.js `^22.19.0 || >=24` and pnpm `11.25.0`; Node.js 24 is recommended.

```sh
pnpm install --frozen-lockfile --ignore-scripts
node scripts/verify.mjs
```

This runs type checks, tests, client build and render/lifecycle checks using fake credentials. CI is configured for Windows/macOS/Linux on Node.js 22/24; a configuration file is not a successful hosted run.

For a source-linked installation, initialize Harness once, fully quit it, then run:

```sh
node scripts/desktop-install.mjs --check
node scripts/desktop-install.mjs --install
```

Append `--harness-dir "path to Harness"` for a custom location. Keep the source directory and dependencies for linked installations. GUI installations are independent of the source folder. Uninstall through the GUI or `node scripts/desktop-install.mjs --uninstall`.

See [installer builds](installer/README.md), [Windows guide](docs/WINDOWS.md), [Linux guide](docs/LINUX.md), [repository setup](START_HERE.md), [release checklist](docs/RELEASING.md), and [artwork/prompts](docs/BRANDING.md).

## Attribution and license

[MIT](LICENSE), derived from [ECHOUniverse/dsh-balance](https://github.com/ECHOUniverse/dsh-balance). Original copyright is preserved; see [NOTICE.md](NOTICE.md).

This is an unofficial community project, not affiliated with or endorsed by DeepSeek. The package identity remains `@local/dsh-balance` for existing installations. Do not install this fork and upstream together in one profile.
