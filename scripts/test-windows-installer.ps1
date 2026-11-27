# CI-only fixture test. This does not launch Harness or modify a real profile.
$ErrorActionPreference = 'Stop'
$fixture = Join-Path ([System.IO.Path]::GetTempPath()) ('balance 测试 & fixture ' + [guid]::NewGuid().ToString())
try {
    $resources = Join-Path $fixture 'resources'
    New-Item -ItemType Directory -Path $resources -Force | Out-Null
    New-Item -ItemType File -Path (Join-Path $resources 'app.asar') | Out-Null
    New-Item -ItemType File -Path (Join-Path $fixture 'DeepSeek Harness.exe') | Out-Null
    $powerShell = (Get-Process -Id $PID).Path
    & $powerShell -NoProfile -File (Join-Path $PSScriptRoot 'install-windows.ps1') -HarnessDirectory $fixture -CheckOnly
    if ($LASTEXITCODE -ne 0) { throw 'Windows installation preflight failed.' }
} finally {
    if (Test-Path -LiteralPath $fixture) { Remove-Item -LiteralPath $fixture -Recurse -Force }
}
