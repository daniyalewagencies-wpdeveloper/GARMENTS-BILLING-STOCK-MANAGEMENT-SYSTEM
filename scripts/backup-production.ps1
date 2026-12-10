# Rashid Press / Developed by M&D Technologies
# Read-only logical export. No migrations, reset, deployment, or cloud project creation.
# Requires Node/npm (npx), Docker Desktop running, and the production database password.
$ErrorActionPreference = 'Stop'
$projectRef = 'ndalfuvyjckhktufvlng'
$backupRoot = Join-Path $HOME ('Rashid-Press-Production-Backup-' + (Get-Date -Format 'yyyyMMdd-HHmmss'))
if (-not (Get-Command npx.cmd -ErrorAction SilentlyContinue)) { throw 'Install Node.js (with npm) first.' }
if (-not (Get-Command docker -ErrorAction SilentlyContinue)) { throw 'Install and start Docker Desktop first.' }
& docker info *> $null
if ($LASTEXITCODE -ne 0) { throw 'Docker Desktop must be running.' }
Write-Host 'Open the PRODUCTION Supabase dashboard, Connect > Session pooler (port 5432).'
Write-Host 'Replace the password placeholder with the URL-encoded database password. Do not share the resulting URL.'
$secureUrl = Read-Host 'Paste the complete production connection URI (hidden)' -AsSecureString
$ptr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secureUrl)
try {
    $dbUrl = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($ptr)
    $uri = [Uri]$dbUrl
    $username = ($uri.UserInfo -split ':',2)[0]
    $isPooler = $uri.Host -match '\.pooler\.supabase\.com$' -and $username -eq "postgres.$projectRef"
    $isDirect = $uri.Host -eq "db.$projectRef.supabase.co" -and $username -eq 'postgres'
    if ($uri.Scheme -notin @('postgresql','postgres') -or $uri.Port -ne 5432 -or $uri.AbsolutePath -ne '/postgres' -or (-not ($isPooler -or $isDirect)) -or $uri.UserInfo -notmatch ':') { throw 'Refused: URI must target the existing production project on port 5432.' }
    if ($dbUrl -match '\[YOUR-PASSWORD\]') { throw 'Replace the password placeholder first.' }
    New-Item -ItemType Directory -Path $backupRoot | Out-Null
    # Older/current CLI forms. Prefer --db-url where available.
    $helpOutput = & npx.cmd --yes supabase db dump --help 2>&1 | Out-String
    if ($LASTEXITCODE -ne 0) { throw 'Supabase CLI could not be started.' }
    $targetArg = if ($helpOutput -match '--db-url') { "--db-url=$dbUrl" } elseif ($helpOutput -match '--remote') { "--remote=$dbUrl" } else { throw 'Unsupported CLI version: no remote database URL option found.' }
    function Invoke-BackupDump([string]$file, [string[]]$extra) {
        & npx.cmd --yes supabase db dump $targetArg -f (Join-Path $backupRoot $file) @extra
        if ($LASTEXITCODE -ne 0) { throw "Dump failed: $file. Do not deploy or treat this backup as complete." }
        if ((Get-Item (Join-Path $backupRoot $file)).Length -le 0) { throw "Empty dump: $file" }
    }
    Invoke-BackupDump 'roles.sql' @('--role-only')
    Invoke-BackupDump 'schema.sql' @()
    Invoke-BackupDump 'data.sql' @('--data-only','--use-copy','-x','storage.buckets_vectors','-x','storage.vector_indexes')
    # Check COPY blocks without printing or exporting any row contents.
    function Get-CopyRowCount([string]$schema, [string]$table) {
        $pattern = '^COPY\s+"?' + [regex]::Escape($schema) + '"?\."?' + [regex]::Escape($table) + '"?\s*\('
        $inside = $false; $found = $false; $count = 0
        foreach ($line in [System.IO.File]::ReadLines((Join-Path $backupRoot 'data.sql'))) {
            if (-not $inside -and $line -match $pattern) { $inside = $true; $found = $true; continue }
            if ($inside -and $line -eq '\.') { return $count }
            if ($inside) { $count++ }
        }
        throw "Missing or incomplete COPY block for $schema.$table"
    }
    $authCount = Get-CopyRowCount 'auth' 'users'
    $profileCount = Get-CopyRowCount 'public' 'profiles'
    $settingsCount = Get-CopyRowCount 'public' 'business_settings'
    if ($authCount -lt 1 -or $profileCount -lt 1 -or $settingsCount -lt 1) { throw 'Backup does not contain the existing owner and business settings. Do not deploy.' }
    # Existing app-specific trigger in the managed auth schema, verified by connected SQL.
    # Save separately because the CLI schema export excludes managed schemas.
    @'
-- Verified production custom auth trigger definition, captured 2026-12-10 PKT.
-- Recovery reference only. Recreate on a separate restore target if absent;
-- never run this against live production merely to make a backup.
CREATE TRIGGER on_auth_user_created AFTER INSERT ON auth.users FOR EACH ROW EXECUTE FUNCTION public.handle_new_auth_user();
'@ | Set-Content -LiteralPath (Join-Path $backupRoot 'auth-trigger-reference.sql') -Encoding UTF8
    $files = @('roles.sql','schema.sql','data.sql','auth-trigger-reference.sql') | ForEach-Object {
        $p = Join-Path $backupRoot $_
        [ordered]@{name=$_; bytes=(Get-Item $p).Length; sha256=(Get-FileHash $p -Algorithm SHA256).Hash}
    }
    $evidence = [ordered]@{project_ref=$projectRef; created_utc=(Get-Date).ToUniversalTime().ToString('o'); dump_status='all_three_exports_successful'; file_checks='nonempty_files_and_required_COPY_rows'; restore_test='not_performed'; auth_users=$authCount; profiles=$profileCount; business_settings=$settingsCount; files=$files}
    $evidence | ConvertTo-Json -Depth 5 | Set-Content -LiteralPath (Join-Path $backupRoot 'backup-evidence.json') -Encoding UTF8
    Write-Host "BACKUP FILE CHECKS PASSED: $backupRoot"
    Write-Host 'Keep the SQL dumps private and encrypted. Share only backup-evidence.json, not the SQL files or connection URI.'
} finally {
    $dbUrl = $null; $targetArg = $null
    [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($ptr)
    $secureUrl.Dispose()
}
