$ErrorActionPreference = 'Stop'
$destination = Join-Path $PSScriptRoot '../.env'
$rows = @()
$existing = @()
if (Test-Path -LiteralPath $destination) {
    $existing = [IO.File]::ReadAllLines($destination)
} elseif (Get-NetTCPConnection -State Listen -LocalPort 8080 -ErrorAction SilentlyContinue) {
    $rows += 'WEB_PORT=18080'
} else { $rows += 'WEB_PORT=8080' }
foreach ($name in 'DB_PASSWORD','REPORTER_PASSWORD','OFFICER_PASSWORD','FAMILY_PASSWORD','SECOND_FAMILY_PASSWORD','VOLUNTEER_PASSWORD','RESTORER_PASSWORD','REVIEWER_PASSWORD','AI_SERVICE_TOKEN','IOT_LAB_KEY','ADMIN_PASSWORD','MQTT_API_PASSWORD','IOT_BOX_KEY','IOT_COLD_KEY') {
    if ($existing -match "^$name=") { continue }
    $bytes = New-Object byte[] 24
    $rng = [Security.Cryptography.RandomNumberGenerator]::Create()
    try { $rng.GetBytes($bytes) } finally { $rng.Dispose() }
    $rows += "$name=$([Convert]::ToBase64String($bytes))"
}
if ($rows.Count) {
    if ($existing.Count -and ![IO.File]::ReadAllText($destination).EndsWith("`n")) {
        [IO.File]::AppendAllText($destination, [Environment]::NewLine)
    }
    [IO.File]::AppendAllLines($destination, [string[]]$rows)
}
Write-Host 'Đã kiểm tra cấu hình demo.'
