param(
  [int]$IntervalSeconds = 15,
  [string]$Branch = "main"
)

$env:GIT_TERMINAL_PROMPT = "0"
$RepoRoot = Resolve-Path (Join-Path $PSScriptRoot "..")
Set-Location $RepoRoot

Write-Output "Track Tech GitHub Auto-Sync Watcher active on $RepoRoot (branch: $Branch, interval: ${IntervalSeconds}s)."

while ($true) {
  try {
    $status = git status --porcelain
    if (-not [string]::IsNullOrWhiteSpace($status)) {
      $ts = Get-Date -Format "yyyy-MM-dd HH:mm:ss"
      git add -A
      git commit -m "Auto-save Track Tech ($ts)"
      git push origin $Branch
      Write-Output "[$ts] Auto-pushed local changes to GitHub ($Branch)."
    }
  } catch {
    Write-Warning "Auto-sync warning: $($_.Exception.Message)"
  }
  Start-Sleep -Seconds $IntervalSeconds
}
