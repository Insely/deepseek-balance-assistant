[CmdletBinding()]
param(
    [string]$HarnessDirectory,
    [switch]$CheckOnly,
    [switch]$Uninstall,
    [switch]$RuntimeTest
)
$ErrorActionPreference = 'Stop'
if ($Uninstall -and $RuntimeTest) { throw 'Choose either Uninstall or RuntimeTest.' }
$node = Get-Command node.exe -ErrorAction Stop
$entry = Join-Path $PSScriptRoot 'desktop-install.mjs'
$arguments = @($entry)
if ($HarnessDirectory) { $arguments += @('--harness-dir', $HarnessDirectory) }
if ($CheckOnly) { $arguments += '--check' }
if ($Uninstall) { $arguments += '--uninstall' }
elseif ($RuntimeTest) { $arguments += '--runtime-test' }
else { $arguments += '--install' }
& $node.Source @arguments
exit $LASTEXITCODE
