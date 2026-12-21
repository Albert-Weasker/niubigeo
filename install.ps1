# NiubiGEO standalone binary installer for Windows (PowerShell)
# Usage:
#   irm https://raw.githubusercontent.com/Albert-Weasker/niubigeo/main/install.ps1 | iex

$ErrorActionPreference = "Stop"

$Repo = "Albert-Weasker/niubigeo"
$Version = if ($env:NIUBIGEO_VERSION) { $env:NIUBIGEO_VERSION } else { "latest" }
$InstallDir = if ($env:NIUBIGEO_INSTALL_DIR) { $env:NIUBIGEO_INSTALL_DIR } else { Join-Path $HOME ".niubigeo\bin" }
$Asset = "niubigeo-windows-x64.exe"

if ($Version -eq "latest") {
    $BaseUrl = "https://github.com/$Repo/releases/latest/download"
} else {
    $Tag = if ($Version.StartsWith("v")) { $Version } else { "v$Version" }
    $BaseUrl = "https://github.com/$Repo/releases/download/$Tag"
}

$DownloadUrl = "$BaseUrl/$Asset"
$SumsUrl = "$BaseUrl/SHA256SUMS"

$TmpDir = Join-Path ([System.IO.Path]::GetTempPath()) ("niubigeo-install-" + [System.Guid]::NewGuid().ToString("N"))
New-Item -ItemType Directory -Path $TmpDir -Force | Out-Null

try {
    $BinTmp = Join-Path $TmpDir $Asset
    $SumsTmp = Join-Path $TmpDir "SHA256SUMS"

    Write-Host "Downloading $Asset ($Version)..."
    Invoke-WebRequest -Uri $DownloadUrl -OutFile $BinTmp -UseBasicParsing
    Invoke-WebRequest -Uri $SumsUrl -OutFile $SumsTmp -UseBasicParsing

    $ExpectedLine = Get-Content $SumsTmp | Where-Object { $_ -match "\s+\*?$([regex]::Escape($Asset))$" } | Select-Object -First 1
    if (-not $ExpectedLine) {
        throw "Could not find checksum for $Asset in SHA256SUMS"
    }
    $ExpectedHash = ($ExpectedLine.Trim() -split "\s+")[0].ToLowerInvariant()
    $ActualHash = (Get-FileHash -Path $BinTmp -Algorithm SHA256).Hash.ToLowerInvariant()
    if ($ActualHash -ne $ExpectedHash) {
        throw "SHA256 verification failed for $Asset (expected $ExpectedHash, got $ActualHash)"
    }

    New-Item -ItemType Directory -Path $InstallDir -Force | Out-Null
    $Dest = Join-Path $InstallDir "niubigeo.exe"
    Move-Item -Path $BinTmp -Destination $Dest -Force

    $UserPath = [Environment]::GetEnvironmentVariable("Path", "User")
    $PathParts = if ($UserPath) { $UserPath -split ";" } else { @() }
    if ($PathParts -notcontains $InstallDir) {
        $NewUserPath = if ($UserPath) { "$UserPath;$InstallDir" } else { $InstallDir }
        [Environment]::SetEnvironmentVariable("Path", $NewUserPath, "User")
    }
    if (($env:Path -split ";") -notcontains $InstallDir) {
        $env:Path = "$InstallDir;$env:Path"
    }

    $Ver = & $Dest --version 2>$null
    Write-Host ""
    Write-Host "Installed NiubiGEO v$Ver to $Dest (SHA256 verified)"
    Write-Host ""
    Write-Host "Quick start (restart terminal if 'niubigeo' is not yet recognized):"
    Write-Host "  niubigeo ui                     # Open local static workbench (19 zero-key cases)"
    Write-Host "  niubigeo auth set ngk_live_...  # Save API key (https://niubigeo.ai/platform)"
    Write-Host "  niubigeo diagnose posthog.com   # Run live multi-AI diagnosis"
} finally {
    Remove-Item -Path $TmpDir -Recurse -Force -ErrorAction SilentlyContinue
}
