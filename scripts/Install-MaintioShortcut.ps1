$ErrorActionPreference = "Stop"

$root = Split-Path -Parent $PSScriptRoot
$launcherPath = Join-Path $PSScriptRoot "Start-MaintioCRM.vbs"
$iconDir = Join-Path $root "assets"
$iconPath = Join-Path $iconDir "maintio-crm-app.ico"
$desktopPath = [Environment]::GetFolderPath("Desktop")
$shortcutPath = Join-Path $desktopPath "Maintio CRM.lnk"

if (-not (Test-Path -LiteralPath $iconDir)) {
    New-Item -ItemType Directory -Path $iconDir | Out-Null
}

if (-not (Test-Path -LiteralPath $iconPath)) {
    throw "Maintio CRM icon not found: $iconPath"
}

$shell = New-Object -ComObject WScript.Shell
$shortcut = $shell.CreateShortcut($shortcutPath)
$shortcut.TargetPath = Join-Path $env:WINDIR "System32\wscript.exe"
$shortcut.Arguments = "`"$launcherPath`""
$shortcut.WorkingDirectory = $root
$shortcut.IconLocation = $iconPath
$shortcut.WindowStyle = 7
$shortcut.Description = "Start Maintio CRM"
$shortcut.Save()

Write-Host "Created shortcut: $shortcutPath"
Write-Host "Icon: $iconPath"
