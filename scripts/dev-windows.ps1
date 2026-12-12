<#
.SYNOPSIS
    Launch the AIYOUMOVIE Windows app from this working tree.

.DESCRIPTION
    Installs the pinned Electron build once, isolates projects and caches in a
    dev data directory, and starts Electron against Windows/.

    The app keeps DSH, speech models and ffmpeg under its resource directory.
    This script points at the repository copy of AgentRuntime so edits are
    picked up on the next launch.

    Keep the Electron version and hash in sync with
    scripts/package-aiyoumovie-windows.sh.

.PARAMETER Data
    Directory for projects, caches and settings. Defaults to .dev-data.

.PARAMETER Install
    Install dependencies and the pinned Electron build, then exit.

.PARAMETER PassThru
    Extra arguments forwarded to Electron, for example --no-sandbox.
#>
[CmdletBinding()]
param(
    [string] $Data,
    [switch] $Install,
    [Parameter(ValueFromRemainingArguments = $true)]
    [string[]] $PassThru = @()
)

$ErrorActionPreference = 'Stop'

$repo = Split-Path -Parent $PSScriptRoot
$appDir = Join-Path $repo 'Windows'

# Keep in sync with scripts/package-aiyoumovie-windows.sh.
$electronVersion = '45.5.0'
$electronSha = '20155c8b8aa5b1f575f3757bdf21490e0bac2f19a65a26ce9ba99bcf9f2c69bd'

if (-not (Test-Path (Join-Path $appDir 'package.json'))) {
    throw "Missing Windows/package.json under $repo"
}

if (-not $Data) { $Data = Join-Path $repo '.dev-data' }

if (-not (Test-Path (Join-Path $appDir 'node_modules\yauzl'))) {
    Write-Host 'Installing Windows dependencies from package-lock.json...'
    Push-Location $appDir
    try {
        npm ci --no-audit --no-fund
        if ($LASTEXITCODE -ne 0) { throw "npm ci failed with exit code $LASTEXITCODE" }
    } finally { Pop-Location }
}

$electronDir = Join-Path $appDir 'node_modules\electron\dist'
$electronBin = Join-Path $electronDir 'electron.exe'

# The electron npm package downloads its binary in a postinstall step that some
# sandboxed shells skip, so verify the binary and fetch the pinned build here.
if (-not (Test-Path $electronBin)) {
    Write-Host "Installing Electron $electronVersion..."
    Push-Location $appDir
    try {
        npm install --no-save --no-audit --no-fund "electron@$electronVersion"
        if ($LASTEXITCODE -ne 0) { throw "npm install electron failed with exit code $LASTEXITCODE" }
    } finally { Pop-Location }
}

if (-not (Test-Path $electronBin)) {
    $archive = Join-Path ([System.IO.Path]::GetTempPath()) "electron-v$electronVersion-win32-x64.zip"
    $verified = $false
    if (Test-Path $archive) {
        $verified = (Get-FileHash $archive -Algorithm SHA256).Hash -eq $electronSha.ToUpperInvariant()
    }
    if (-not $verified) {
        $url = "https://github.com/electron/electron/releases/download/v$electronVersion/electron-v$electronVersion-win32-x64.zip"
        Write-Host "Downloading Electron $electronVersion..."
        & curl.exe --fail --location --silent --show-error --retry 3 --connect-timeout 20 --max-time 1800 --output $archive $url
        if ($LASTEXITCODE -ne 0) { throw "Electron download failed with exit code $LASTEXITCODE" }
    }
    $hash = (Get-FileHash $archive -Algorithm SHA256).Hash
    if ($hash -ne $electronSha.ToUpperInvariant()) {
        throw "Electron archive failed verification. Expected $electronSha but got $hash."
    }
    if (Test-Path $electronDir) { Remove-Item $electronDir -Recurse -Force }
    Expand-Archive -Path $archive -DestinationPath $electronDir -Force
    Set-Content -Path (Join-Path $appDir 'node_modules\electron\path.txt') -Value 'electron.exe' -NoNewline -Encoding ascii
    if (-not (Test-Path $electronBin)) { throw "Electron did not unpack to $electronBin" }
}

if ($Install) {
    Write-Host "Windows dev dependencies are ready in $appDir\node_modules."
    return
}

# Electron starts as plain Node when the shell exports ELECTRON_RUN_AS_NODE,
# leaving app undefined and crashing at require('electron'). Clear it for the
# child process only so the caller's session is untouched.
Remove-Item Env:ELECTRON_RUN_AS_NODE -ErrorAction SilentlyContinue

New-Item -ItemType Directory -Force -Path $Data | Out-Null
$devData = (Resolve-Path -LiteralPath $Data).Path

$env:AIYOUMOVIE_DEV_DATA = $devData
if (-not $env:AIYOUMOVIE_DEV_RESOURCES) {
    $env:AIYOUMOVIE_DEV_RESOURCES = Join-Path $repo 'AgentRuntime'
}
if (-not $env:AIYOUMOVIE_DEV_FFMPEG) {
    $ffmpeg = (Get-Command ffmpeg -ErrorAction SilentlyContinue).Source
    if ($ffmpeg) { $env:AIYOUMOVIE_DEV_FFMPEG = $ffmpeg }
}
if (-not $env:AIYOUMOVIE_DEV_FFPROBE) {
    $ffprobe = (Get-Command ffprobe -ErrorAction SilentlyContinue).Source
    if ($ffprobe) { $env:AIYOUMOVIE_DEV_FFPROBE = $ffprobe }
}

Write-Host "AIYOUMOVIE dev: data=$devData resources=$env:AIYOUMOVIE_DEV_RESOURCES"

# Chromium's sandbox cannot initialise in some headless, containerised or
# otherwise restricted shells and the app exits with 0x80000003 before the
# first window. Set AIYOUMOVIE_DEV_SANDBOX=0 to launch without it; the normal
# desktop default stays on.
if ($env:AIYOUMOVIE_DEV_SANDBOX -eq '0') {
    $PassThru = @('--no-sandbox') + $PassThru
}

$arguments = @($appDir) + $PassThru
& $electronBin @arguments
exit $LASTEXITCODE
