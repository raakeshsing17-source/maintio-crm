$ErrorActionPreference = "Stop"

$root = Split-Path -Parent $PSScriptRoot
$backendDir = Join-Path $root "backend"
$appUrl = "http://localhost:4000"
$healthUrl = "$appUrl/health"
$runtimeDir = Join-Path $env:LOCALAPPDATA "MaintioCRM"
$buildLog = Join-Path $runtimeDir "build.log"
$buildErrorLog = Join-Path $runtimeDir "build-error.log"
$databaseLog = Join-Path $runtimeDir "database.log"
$databaseErrorLog = Join-Path $runtimeDir "database-error.log"
$serverOutputLog = Join-Path $runtimeDir "server-output.log"
$serverErrorLog = Join-Path $runtimeDir "server-error.log"
$pidPath = Join-Path $runtimeDir "server.pid"

function Show-LauncherError {
    param([string] $Message)

    try {
        $shell = New-Object -ComObject WScript.Shell
        [void] $shell.Popup($Message, 0, "Maintio CRM", 16)
    }
    catch {
        # The launcher normally runs without a console, so there is no fallback UI.
    }
}

function Test-Url {
    param([Parameter(Mandatory = $true)][string] $Url)

    try {
        $response = Invoke-WebRequest -Uri $Url -UseBasicParsing -TimeoutSec 2
        return ($response.StatusCode -ge 200 -and $response.StatusCode -lt 400)
    }
    catch {
        return $false
    }
}

function Invoke-NativeCommand {
    param(
        [Parameter(Mandatory = $true)][string] $FilePath,
        [Parameter(Mandatory = $true)][string[]] $ArgumentList,
        [Parameter(Mandatory = $true)][string] $OutputPath,
        [Parameter(Mandatory = $true)][string] $ErrorPath
    )

    $previousErrorAction = $ErrorActionPreference
    try {
        $ErrorActionPreference = "Continue"
        & $FilePath @ArgumentList 1> $OutputPath 2> $ErrorPath
        return $LASTEXITCODE
    }
    finally {
        $ErrorActionPreference = $previousErrorAction
    }
}

function Wait-ForUrl {
    param(
        [Parameter(Mandatory = $true)][string] $Url,
        [int] $TimeoutSeconds = 45
    )

    $deadline = (Get-Date).AddSeconds($TimeoutSeconds)
    while ((Get-Date) -lt $deadline) {
        if (Test-Url -Url $Url) {
            return $true
        }

        Start-Sleep -Milliseconds 750
    }

    return $false
}

function Test-BuildRequired {
    $backendArtifact = Join-Path $backendDir "dist\src\server.js"
    $launchArtifact = Join-Path $backendDir "dist\src\local-launch-session.js"
    $frontendArtifact = Join-Path $root "frontend\dist\index.html"

    if (-not (Test-Path -LiteralPath $backendArtifact) -or -not (Test-Path -LiteralPath $launchArtifact) -or -not (Test-Path -LiteralPath $frontendArtifact)) {
        return $true
    }

    $oldestArtifact = @(
        (Get-Item -LiteralPath $backendArtifact).LastWriteTimeUtc,
        (Get-Item -LiteralPath $frontendArtifact).LastWriteTimeUtc
    ) | Sort-Object | Select-Object -First 1

    $inputPaths = @(
        (Join-Path $root "backend\src"),
        (Join-Path $root "frontend\src"),
        (Join-Path $root "backend\package.json"),
        (Join-Path $root "frontend\package.json"),
        (Join-Path $root "frontend\vite.config.ts"),
        (Join-Path $root "pnpm-lock.yaml")
    )

    foreach ($inputPath in $inputPaths) {
        $items = if (Test-Path -LiteralPath $inputPath -PathType Container) {
            Get-ChildItem -LiteralPath $inputPath -Recurse -File
        }
        else {
            Get-Item -LiteralPath $inputPath
        }

        if ($items | Where-Object { $_.LastWriteTimeUtc -gt $oldestArtifact } | Select-Object -First 1) {
            return $true
        }
    }

    return $false
}

function Open-MaintioInChrome {
    $launchArtifact = Join-Path $backendDir "dist\src\local-launch-session.js"
    $launchFragment = & $nodeCommand.Source $launchArtifact
    if ($LASTEXITCODE -ne 0 -or -not $launchFragment) {
        throw "Maintio CRM could not create a local sign-in session. Check the admin settings in backend/.env."
    }
    $launchUrl = "$appUrl#$launchFragment"

    $chromeCandidates = @(
        (Join-Path $env:ProgramFiles "Google\Chrome\Application\chrome.exe"),
        (Join-Path ${env:ProgramFiles(x86)} "Google\Chrome\Application\chrome.exe"),
        (Join-Path $env:LOCALAPPDATA "Google\Chrome\Application\chrome.exe")
    )

    $chromePath = $chromeCandidates | Where-Object { Test-Path -LiteralPath $_ } | Select-Object -First 1
    if ($chromePath) {
        Start-Process -FilePath $chromePath -ArgumentList $launchUrl
        return
    }

    Start-Process $launchUrl
}

try {
    if (-not (Test-Path -LiteralPath $runtimeDir)) {
        New-Item -ItemType Directory -Path $runtimeDir | Out-Null
    }

    $dockerCommand = Get-Command docker -ErrorAction SilentlyContinue
    $pnpmCommand = Get-Command pnpm -ErrorAction SilentlyContinue
    $nodeCommand = Get-Command node -ErrorAction SilentlyContinue

    if (-not $dockerCommand) {
        throw "Docker was not found. Install or start Docker Desktop, then open Maintio CRM again."
    }
    if (-not $pnpmCommand -or -not $nodeCommand) {
        throw "Node.js or pnpm was not found. Install the project tools, then open Maintio CRM again."
    }

    Set-Location -LiteralPath $root
    $databaseExitCode = Invoke-NativeCommand `
        -FilePath $dockerCommand.Source `
        -ArgumentList @("compose", "up", "-d", "db") `
        -OutputPath $databaseLog `
        -ErrorPath $databaseErrorLog
    if ($databaseExitCode -ne 0) {
        throw "The Maintio CRM database could not start. Please start Docker Desktop and try again.`n`nDetails: $databaseErrorLog"
    }

    if (Test-BuildRequired) {
        $buildExitCode = Invoke-NativeCommand `
            -FilePath $pnpmCommand.Source `
            -ArgumentList @("build") `
            -OutputPath $buildLog `
            -ErrorPath $buildErrorLog
        if ($buildExitCode -ne 0) {
            throw "Maintio CRM could not create its production build.`n`nDetails: $buildErrorLog"
        }
    }

    if ((Test-Url -Url $healthUrl) -and (Test-Url -Url $appUrl)) {
        Open-MaintioInChrome
        exit 0
    }

    $env:NODE_ENV = "production"
    $serverProcess = Start-Process `
        -FilePath $nodeCommand.Source `
        -ArgumentList "dist/src/server.js" `
        -WorkingDirectory $backendDir `
        -WindowStyle Hidden `
        -RedirectStandardOutput $serverOutputLog `
        -RedirectStandardError $serverErrorLog `
        -PassThru

    Set-Content -LiteralPath $pidPath -Value $serverProcess.Id

    if (-not (Wait-ForUrl -Url $appUrl)) {
        throw "Maintio CRM could not start. Check the server log for details.`n`nDetails: $serverErrorLog"
    }

    Open-MaintioInChrome
}
catch {
    Show-LauncherError -Message $_.Exception.Message
    exit 1
}
