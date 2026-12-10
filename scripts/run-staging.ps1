$ErrorActionPreference = "Stop"

$projectRoot = (Resolve-Path (Join-Path $PSScriptRoot "..")).Path
$configPath = Join-Path $projectRoot ".env.staging.local"
$expectedProjectRef = "nnyygqrxalgmpeeooykx"

if (-not (Test-Path -LiteralPath $configPath)) {
  throw "Missing .env.staging.local. Copy the required staging values into that ignored local file first."
}

$productionEnvPath = Join-Path $projectRoot ".env.local"
if (Test-Path -LiteralPath $productionEnvPath) {
  $allowedNames = @(
    "NEXT_PUBLIC_SUPABASE_URL",
    "NEXT_PUBLIC_SUPABASE_ANON_KEY",
    "NEXT_PUBLIC_SITE_URL",
    "SUPABASE_SECRET_KEY",
    "SUPABASE_SERVICE_ROLE_KEY"
  )
  $unexpectedNames = Get-Content -LiteralPath $productionEnvPath | ForEach-Object {
    if ($_ -match '^\s*([^#=\s]+)\s*=') { $matches[1] }
  } | Where-Object { $_ -notin $allowedNames }
  if ($unexpectedNames) {
    throw "Refusing to launch staging while .env.local has extra variables that this launcher cannot override. Values are not read or printed."
  }
}

$config = @{}
foreach ($line in Get-Content -LiteralPath $configPath) {
  if ($line -match '^\s*#' -or $line -notmatch '^\s*([^=]+)=(.*)$') { continue }
  $config[$matches[1].Trim()] = $matches[2].Trim().Trim('"').Trim("'")
}

$projectUrl = $config["NEXT_PUBLIC_SUPABASE_URL"]
$anonKey = $config["NEXT_PUBLIC_SUPABASE_ANON_KEY"]
$secretKey = $config["SUPABASE_SECRET_KEY"]
$siteUrl = $config["NEXT_PUBLIC_SITE_URL"]

if (-not $projectUrl -or -not $anonKey -or -not $secretKey -or -not $siteUrl) {
  throw "Set NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY, SUPABASE_SECRET_KEY, and NEXT_PUBLIC_SITE_URL in .env.staging.local. Values are not printed."
}

try {
  $parsedProjectUrl = [uri]$projectUrl
  $parsedSiteUrl = [uri]$siteUrl
} catch {
  throw "The staging project URL or local site URL is invalid. Values are not printed."
}

if ($parsedProjectUrl.Scheme -ne "https" -or $parsedProjectUrl.Host.Split('.')[0] -ne $expectedProjectRef) {
  throw "Refusing to start: .env.staging.local must point to staging project $expectedProjectRef."
}
if ($parsedSiteUrl.Scheme -notin @("http", "https") -or -not $parsedSiteUrl.IsLoopback) {
  throw "Refusing to start: NEXT_PUBLIC_SITE_URL must use a local loopback origin for this staging launcher."
}

# Process environment takes precedence over .env.local in Next.js. Clear the legacy
# admin key so it cannot leak in from the production configuration.
$env:NEXT_PUBLIC_SUPABASE_URL = $projectUrl
$env:NEXT_PUBLIC_SUPABASE_ANON_KEY = $anonKey
$env:SUPABASE_SECRET_KEY = $secretKey
$env:SUPABASE_SERVICE_ROLE_KEY = ""
$env:NEXT_PUBLIC_SITE_URL = $siteUrl

Push-Location $projectRoot
try {
  npm run dev -- --hostname 127.0.0.1
  if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
} finally {
  Pop-Location
}
