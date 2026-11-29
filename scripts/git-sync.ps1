# git-sync.ps1 - quiet two-way sync for reel-studio-heavy.
# Runs from Windows Task Scheduler every 15 minutes:
#   1. pulls remote changes (rebase + autostash)
#   2. retries pushing any commits that failed earlier (e.g. offline)
# It never creates commits and never touches a repo that is mid-merge/rebase.

$ErrorActionPreference = 'SilentlyContinue'
$repo = Split-Path -Parent $PSScriptRoot
Set-Location $repo

$logDir = Join-Path $env:LOCALAPPDATA 'ReelStudioGitSync'
New-Item -ItemType Directory -Force -Path $logDir | Out-Null
$log = Join-Path $logDir 'sync.log'

function Write-Log([string]$Message) {
  $line = "{0}  {1}" -f (Get-Date -Format 'yyyy-MM-dd HH:mm:ss'), $Message
  Add-Content -Path $log -Value $line
  if ((Get-Item $log -ErrorAction SilentlyContinue).Length -gt 1MB) {
    $tail = Get-Content $log -Tail 200
    Set-Content -Path $log -Value $tail
  }
}

# Never interrupt a merge, rebase, or another git process.
foreach ($marker in @('.git\rebase-merge', '.git\rebase-apply', '.git\MERGE_HEAD', '.git\index.lock')) {
  if (Test-Path (Join-Path $repo $marker)) {
    Write-Log "skip: repository busy ($marker)"
    exit 0
  }
}

$branch = (& git symbolic-ref --short HEAD 2>$null)
if (-not $branch) {
  Write-Log 'skip: detached HEAD'
  exit 0
}

$upstream = (& git rev-parse --abbrev-ref --symbolic-full-name '@{u}' 2>$null)
if (-not $upstream) {
  Write-Log "skip: no upstream for $branch"
  exit 0
}

$before = (& git rev-parse HEAD 2>$null)

$pullOutput = (& git pull --rebase --autostash --quiet 2>&1 | Out-String).Trim()
if ($LASTEXITCODE -ne 0) {
  Write-Log "pull failed: $pullOutput"
} elseif ($pullOutput) {
  Write-Log "pulled: $pullOutput"
}

$after = (& git rev-parse HEAD 2>$null)
if ($before -ne $after) {
  Write-Log "new head: $after"
}

$pushOutput = (& git push --quiet 2>&1 | Out-String).Trim()
if ($LASTEXITCODE -ne 0) {
  Write-Log "push failed: $pushOutput"
}
