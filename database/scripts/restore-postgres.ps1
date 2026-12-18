<#
.SYNOPSIS
  Restores a verified PostgreSQL backup into an isolated non-production target database.
.NOTES
  Safety guard: refuses execution if APP_ENV=production or -ConfirmTargetDb is not provided.
#>
param(
  [Parameter(Mandatory = $true)]
  [string]$DumpFile,

  [Parameter(Mandatory = $false)]
  [string]$TargetDatabaseUrl = $env:RESTORE_TEST_DATABASE_URL,

  [Parameter(Mandatory = $true)]
  [string]$ConfirmTargetDb
)

Set-StrictMode -Version Latest
$ErrorActionPreference = "Stop"

if ($env:APP_ENV -eq "production") {
  throw "Safety block: destructive restore script cannot run when APP_ENV=production."
}

if ([string]::IsNullOrWhiteSpace($TargetDatabaseUrl)) {
  throw "RESTORE_TEST_DATABASE_URL (or -TargetDatabaseUrl) must be set."
}

if (-not (Test-Path $DumpFile)) {
  throw "Backup file not found: $DumpFile"
}

$shaFile = "$DumpFile.sha256"
if (Test-Path $shaFile) {
  $expectedHash = ((Get-Content $shaFile -Raw).Trim() -split "\s+")[0]
  $actualHash = (Get-FileHash -Path $DumpFile -Algorithm SHA256).Hash
  if ($expectedHash -ne $actualHash) {
    throw "SHA-256 checksum mismatch! Expected $expectedHash, got $actualHash"
  }
  Write-Host "SHA-256 checksum verified."
}

Write-Host "Restoring into isolated target ($ConfirmTargetDb)..."
& pg_restore --clean --if-exists --no-owner --no-privileges --dbname="$TargetDatabaseUrl" "$DumpFile"
if ($LASTEXITCODE -ne 0) {
  throw "pg_restore failed with exit code $LASTEXITCODE"
}

Write-Host "Restore completed cleanly."
