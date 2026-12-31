Add-Type -AssemblyName System.Windows.Forms
Add-Type -AssemblyName System.Drawing
Add-Type -AssemblyName System.Net.Http
[System.Windows.Forms.Application]::EnableVisualStyles()

$url = 'http://127.0.0.1:4173'
$projectDirectory = $PSScriptRoot
$httpHandler = New-Object Net.Http.HttpClientHandler
$httpHandler.UseProxy = $false
$http = New-Object Net.Http.HttpClient($httpHandler)
$http.Timeout = [TimeSpan]::FromSeconds(5)
$script:failures = 0
$script:probe = $null
$script:ready = $false
$script:serverError = $null
$script:server = $null
$script:deadline = $null
$script:holdMessage = $false

$form = New-Object Windows.Forms.Form
$form.Text = 'AstroMN'
$form.ClientSize = New-Object Drawing.Size(464, 267)
$form.StartPosition = 'CenterScreen'
$form.FormBorderStyle = 'FixedDialog'
$form.MaximizeBox = $false
$form.Font = New-Object Drawing.Font('Segoe UI', 10)

$title = New-Object Windows.Forms.Label
$title.Text = 'AstroMN'
$title.Font = New-Object Drawing.Font('Segoe UI', 22, [Drawing.FontStyle]::Bold)
$title.SetBounds(20, 14, 420, 42)

$address = New-Object Windows.Forms.TextBox
$address.Text = $url
$address.ReadOnly = $true
$address.SetBounds(23, 65, 418, 28)

$status = New-Object Windows.Forms.Label
$status.SetBounds(23, 105, 418, 48)

$startButton = New-Object Windows.Forms.Button
$startButton.Text = 'Ажиллуулах'
$startButton.SetBounds(23, 160, 128, 37)

$openButton = New-Object Windows.Forms.Button
$openButton.Text = 'Сайтыг нээх'
$openButton.SetBounds(165, 160, 128, 37)

$stopButton = New-Object Windows.Forms.Button
$stopButton.Text = 'Зогсоох'
$stopButton.SetBounds(307, 160, 134, 37)

$adminButton = New-Object Windows.Forms.Button
$adminButton.Text = 'Админ хэсгийг нээх'
$adminButton.SetBounds(23, 207, 418, 36)
$adminButton.Enabled = $false
$form.Controls.AddRange(@($title, $address, $status, $startButton, $openButton, $stopButton, $adminButton))
$form.AcceptButton = $startButton

function Update-Health {
    if ($script:probe) {
        if (!$script:probe.IsCompleted) { return }
        try {
            $body = $script:probe.GetAwaiter().GetResult() | ConvertFrom-Json -ErrorAction Stop
            $script:ready = $body.app -eq 'astromn'
        } catch {
            $script:ready = $false
        }
    }
    $script:probe = $http.GetStringAsync("$url/api/health")
}

function Get-StartupError {
    if ($script:serverError -and $script:serverError.Status -eq 'RanToCompletion') {
        $details = $script:serverError.Result
        if ($details -match 'EADDRINUSE') { return '4173 портыг өөр програм ашиглаж байна.' }
        if ($details -match 'node:sqlite|ERR_UNKNOWN_BUILTIN_MODULE') { return 'Node.js 24 шаардлагатай.' }
        if ($details -match 'EACCES|EPERM|SQLITE_CANTOPEN|unable to open database') {
            return 'Мэдээлэл хадгалах хавтас руу бичих эрхийг шалгана уу.'
        }
    }
    return 'Сайт ассангүй. AstroMN.cmd-тэй нэг хавтаст server.mjs байгаа эсэхийг шалгана уу.'
}

function Stop-OwnedServer {
    if ($script:server) {
        try {
            if (!$script:server.HasExited) { $script:server.Kill() }
        } finally {
            $script:server.Dispose()
            $script:server = $null
            $script:deadline = $null
            $script:serverError = $null
        }
    }
}

function Update-Status {
    Update-Health
    if ($script:retryAt -and (Get-Date) -ge $script:retryAt) {
        $script:retryAt = $null
        if (!$script:ready -and !$script:server) { $startButton.PerformClick(); return }
    }
    $ready = $script:ready
    $owned = $script:server -and !$script:server.HasExited
    $starting = $owned -and !$ready -and $script:deadline -and (Get-Date) -lt $script:deadline

    if ($ready) {
        $script:deadline = $null
        $script:retryAt = $null
        $script:failures = 0
        $script:holdMessage = $false
        $status.Text = 'Сайт ажиллаж байна.'
        $form.AcceptButton = $openButton
    } elseif ($starting) {
        $status.Text = 'Сайтыг асааж байна…'
    } else {
        if ($owned) {
            $status.Text = 'Хариу удаж байна. Серверийг дахин шалгаж байна…'
        } elseif ($script:server) {
            $status.Text = Get-StartupError
            if ($script:failures -lt 3) {
                $script:failures++
                $script:retryAt = (Get-Date).AddSeconds(3 * $script:failures)
                $status.Text = 'Сервер зогслоо. Дахин асааж байна…'
            }
            Stop-OwnedServer
            $script:holdMessage = $true
        } elseif (!$script:holdMessage) {
            $status.Text = 'Сайт зогссон.'
        }
        $form.AcceptButton = $startButton
    }
    $startButton.Enabled = !$ready -and !$owned
    $openButton.Enabled = $ready
    $stopButton.Enabled = [bool]($script:server -and !$script:server.HasExited)
    $adminButton.Enabled = $ready
}

$startButton.Add_Click({
    if ($script:retryAt) { $script:failures = 0; $script:retryAt = $null }
    $script:holdMessage = $false
    $nodePath = (Get-Command node.exe -ErrorAction SilentlyContinue).Source
    if (!$nodePath) {
        $installedNode = Join-Path $env:ProgramFiles 'nodejs\node.exe'
        if (Test-Path -LiteralPath $installedNode) { $nodePath = $installedNode }
    }
    if (!$nodePath) {
        $script:holdMessage = $true
        $status.Text = 'Node.js олдсонгүй. Node.js 24 суулгаад дахин нээнэ үү.'
        return
    }
    try {
        $processInfo = New-Object Diagnostics.ProcessStartInfo
        $processInfo.FileName = $nodePath
        $processInfo.Arguments = 'server.mjs'
        $processInfo.WorkingDirectory = $projectDirectory
        $processInfo.UseShellExecute = $false
        $processInfo.CreateNoWindow = $true
        $processInfo.RedirectStandardError = $true
        $processInfo.EnvironmentVariables['PORT'] = '4173'
        $processInfo.EnvironmentVariables['ASTROMN_HOST'] = '127.0.0.1'
        $script:server = [Diagnostics.Process]::Start($processInfo)
        $script:serverError = $script:server.StandardError.ReadToEndAsync()
        $script:deadline = (Get-Date).AddSeconds(10)
        Update-Status
    } catch {
        $script:holdMessage = $true
        $status.Text = 'Серверийг асааж чадсангүй.'
    }
})
$openButton.Add_Click({ Start-Process $url })
$adminButton.Add_Click({ Start-Process "$url/admin-login" })
$stopButton.Add_Click({
    $script:retryAt = $null
    Stop-OwnedServer
    $script:probe = $null
    $script:ready = $false
    Update-Status
})
$timer = New-Object Windows.Forms.Timer
$timer.Interval = 750
$timer.Add_Tick({ Update-Status })
$form.Add_FormClosing({
    $timer.Stop()
    Stop-OwnedServer
})
$form.Add_Shown({
    if ($env:ASTROMN_RESUME_PID) {
        $existing = Get-Process -Id ([int]$env:ASTROMN_RESUME_PID) -ErrorAction SilentlyContinue
        if ($existing -and $existing.ProcessName -eq 'node' -and
            $existing.StartTime.Ticks.ToString() -eq $env:ASTROMN_RESUME_TICKS -and
            (Get-NetTCPConnection -LocalPort 4173 -State Listen -OwningProcess $existing.Id -ErrorAction SilentlyContinue)) {
            $script:server = $existing
            $script:deadline = (Get-Date).AddSeconds(10)
        }
    }
    Update-Status
    $timer.Start()
})
[System.Windows.Forms.Application]::Run($form)
$timer.Dispose()
$http.Dispose()
$form.Dispose()

