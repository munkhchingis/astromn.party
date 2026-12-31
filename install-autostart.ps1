# Registers AstroMN to start automatically when this Windows user signs in, and restarts it
# if it crashes. Run once from PowerShell in this folder:
#   powershell -ExecutionPolicy Bypass -File .\install-autostart.ps1
# Optional: -BackupDir 'E:\AstroMN-backups' (external drive or a synced cloud folder).
# To remove:  Unregister-ScheduledTask -TaskName AstroMN -Confirm:$false
param([string]$BackupDir = '')

$ErrorActionPreference = 'Stop'
$node = (Get-Command node.exe -ErrorAction SilentlyContinue).Source
if (-not $node) {
    $installed = Join-Path $env:ProgramFiles 'nodejs\node.exe'
    if (Test-Path -LiteralPath $installed) { $node = $installed } else { throw 'Node.js олдсонгүй. Node.js 24 суулгана уу.' }
}
$version = [version]((& $node --version).TrimStart('v'))
if ($version -lt [version]'22.13.0') { throw "Node.js $version хэт хуучин. 22.13+ (24 зөвлөмжтэй) суулгана уу." }

$project = $PSScriptRoot
$log = Join-Path $project '.data\server.log'
New-Item -ItemType Directory -Path (Join-Path $project '.data') -Force | Out-Null

# cmd.exe wrapper so environment variables and log redirection work inside the task.
$envPart = 'set PORT=4173&& set ASTROMN_HOST=127.0.0.1'
if ($BackupDir) { $envPart += "&& set `"ASTROMN_BACKUP_DIR=$BackupDir`"" }
$command = "/c $envPart&& `"$node`" server.mjs >> `"$log`" 2>&1"

$action = New-ScheduledTaskAction -Execute 'cmd.exe' -Argument $command -WorkingDirectory $project
$trigger = New-ScheduledTaskTrigger -AtLogOn -User $env:USERNAME
$settings = New-ScheduledTaskSettingsSet -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries `
    -ExecutionTimeLimit ([TimeSpan]::Zero) -RestartCount 999 -RestartInterval (New-TimeSpan -Minutes 1) `
    -MultipleInstances IgnoreNew
Register-ScheduledTask -TaskName 'AstroMN' -Action $action -Trigger $trigger -Settings $settings `
    -Description 'AstroMN website (http://127.0.0.1:4173)' -Force | Out-Null
Start-ScheduledTask -TaskName 'AstroMN'
Write-Output "AstroMN автоматаар асахаар бүртгэгдлээ. Лог: $log"
