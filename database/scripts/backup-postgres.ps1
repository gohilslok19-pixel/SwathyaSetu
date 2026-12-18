<#
.SYNOPSIS
  Creates a logical PostgreSQL custom-format backup with SHA-256 checksum and archive verification.
.NOTES
  Never store backups inside a public bucket or commit backup files to Git.
#>
param(
  [Parameter(Mandatory = $false)]
  [string]$DatabaseUrl = $env:DATABASE_DIRECT_URL,

  [Parameter(Mandatory = $false)]
  [string]$OutputDir = ".\database\backups"
)

Set-StrictMode -Version Latest
$ErrorActionPreference = "Stop"

if ([string]::IsNullOrWhiteSpace($DatabaseUrl)) {
  throw "DATABASE_DIRECT_URL (or -DatabaseUrl) must be set."
}

New-Item -ItemType Directory -Force -Path $OutputDir | Out-Null

$timestamp = (Get-Date).ToUniversalTime().ToString("yyyyMMddTHHmmssZ")
$dumpFile = Join-Path $OutputDir "swasthsetu_$timestamp.dump"
$shaFile = "$dumpFile.sha256"

Write-Host "Creating logical backup at $dumpFile ..."
& pg_dump --format=custom --no-owner --no-privileges --file="$dumpFile" "$DatabaseUrl"
if ($LASTEXITCODE -ne 0) {
  throw "pg_dump failed with exit code $LASTEXITCODE"
}

Write-Host "Verifying dump archive readability..."
& pg_restore --list "$dumpFile" | Out-Null
if ($LASTEXITCODE -ne 0) {
  throw "pg_restore --list verification failed."
}

$hash = (Get-FileHash -Path $dumpFile -Algorithm SHA256).Hash
Set-Content -Path $shaFile -Value "$hash  $(Split-Path -Leaf $dumpFile)" -Encoding ASCII

Write-Host "Backup verified successfully. SHA256: $hash"
