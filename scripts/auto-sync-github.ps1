param(
  [string]$Branch = "main",
  [string]$Message = ""
)

$ErrorActionPreference = "Stop"
$RepoRoot = Resolve-Path (Join-Path $PSScriptRoot "..")
Set-Location $RepoRoot

$status = git status --porcelain
if (-not [string]::IsNullOrWhiteSpace($status)) {
  git add -A
  if ([string]::IsNullOrWhiteSpace($Message)) {
    $ts = Get-Date -Format "yyyy-MM-dd HH:mm:ss"
    $Message = "Auto-sync Track Tech changes ($ts)"
  }
  git commit -m $Message
  Write-Output "Committed changes: $Message"
} else {
  Write-Output "Working tree clean. Checking remote push..."
}

git push -u origin $Branch
Write-Output "Synced to origin/$Branch."
