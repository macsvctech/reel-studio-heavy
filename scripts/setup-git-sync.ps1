# setup-git-sync.ps1 - idempotent setup for two-way GitHub sync.
#
# Recreates everything a fresh clone needs:
#   * repo identity and rebase-on-pull defaults
#   * credential helper that reads the token from Windows Credential Manager
#   * pre-commit / post-commit hooks
#   * the ReelStudioGitSync scheduled task (pull every N minutes)
#
# Usage:
#   powershell -NoProfile -ExecutionPolicy Bypass -File scripts/setup-git-sync.ps1

param(
  [string]$Repo = (Split-Path -Parent $PSScriptRoot),
  [int]$IntervalMinutes = 15
)

$ErrorActionPreference = 'Stop'
Set-Location $Repo

if (-not (Test-Path (Join-Path $Repo '.git'))) {
  throw "No .git directory in $Repo"
}

$helperScript = Join-Path $Repo 'scripts\git-credential-gh.ps1'
if (-not (Test-Path $helperScript)) {
  throw "Missing credential helper: $helperScript"
}
$helperScript = $helperScript -replace '\\', '/'

Write-Host 'Configuring repository...'
& git config --local user.name 'MAC SVC'
& git config --local user.email 'mac.svc2016@gmail.com'
& git config --local core.autocrlf true
& git config --local core.hooksPath 'scripts/git-hooks'
& git config --local push.autoSetupRemote true
& git config --local pull.rebase true
& git config --local rebase.autoStash true

# An empty helper value resets the inherited list (Git for Windows ships an
# interactive "helper-selector" that blocks background pushes). PowerShell
# drops empty native arguments, so the reset goes through cmd.
& cmd /c 'git config --local credential.helper ""'
& git config --local --add credential.helper "!powershell -NoProfile -ExecutionPolicy Bypass -File `"$helperScript`""

Write-Host 'Checking credential helper...'
$probe = "protocol=https`nhost=github.com`n`n" | & git credential fill 2>&1
if ($probe -match '(?m)^password=.+') {
  Write-Host '  ok: token available from Windows Credential Manager'
} else {
  Write-Warning '  no stored GitHub token found. Sign in once with Git Credential Manager, then re-run.'
}

Write-Host "Registering scheduled task (every $IntervalMinutes minutes)..."
$syncScript = (Join-Path $Repo 'scripts\git-sync.ps1')
$action = "powershell.exe -NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File `"$syncScript`""
& schtasks /Create /TN 'ReelStudioGitSync' /SC MINUTE /MO $IntervalMinutes /TR $action /F | Out-Null
if ($LASTEXITCODE -ne 0) {
  Write-Warning '  could not register the scheduled task (schtasks returned a non-zero exit code)'
} else {
  Write-Host '  ok: ReelStudioGitSync'
}

Write-Host ''
Write-Host 'Done. Verify with:'
Write-Host '  git config --local --get-all credential.helper'
Write-Host '  schtasks /Query /TN ReelStudioGitSync /FO LIST'
Write-Host '  npm run sync'
