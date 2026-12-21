$ErrorActionPreference = 'Stop'
$url = 'http://127.0.0.1:5678'
$health = "$url/healthz/readiness"
function Test-N8nReady {
    try {
        $response = Invoke-RestMethod -Uri $health -TimeoutSec 2
        return $response.status -eq 'ok'
    } catch {
        return $false
    }
}
if (-not (Test-N8nReady)) {
    $node = (Get-Command node.exe).Source
    $entry = Join-Path $PSScriptRoot 'node_modules/n8n/bin/n8n'
    if (-not (Test-Path -LiteralPath $entry)) { throw 'n8n is not installed.' }
    $env:N8N_USER_FOLDER = Join-Path $PSScriptRoot 'data'
    $env:N8N_LISTEN_ADDRESS = '127.0.0.1'
    $env:N8N_HOST = '127.0.0.1'
    $env:N8N_PORT = '5678'
    $env:GENERIC_TIMEZONE = 'Asia/Ulaanbaatar'
    New-Item -ItemType Directory -Path $env:N8N_USER_FOLDER -Force | Out-Null
    $log = Join-Path $env:N8N_USER_FOLDER 'n8n.log'
    $errors = Join-Path $env:N8N_USER_FOLDER 'n8n-errors.log'
    $server = Start-Process -FilePath $node -ArgumentList ('"{0}" start' -f $entry) -WindowStyle Hidden -PassThru -WorkingDirectory $PSScriptRoot -RedirectStandardOutput $log -RedirectStandardError $errors
    $deadline = (Get-Date).AddMinutes(2)
    while (-not (Test-N8nReady)) {
        if ($server.HasExited -or (Get-Date) -gt $deadline) {
            throw "n8n did not start. See $log and $errors."
        }
        Start-Sleep -Seconds 1
    }
}
if ($env:N8N_SKIP_BROWSER -ne '1') { Start-Process $url }
Write-Output "n8n is ready at $url"

