$ErrorActionPreference = 'Stop'
$destination = Join-Path $PSScriptRoot '../.env'
if (Test-Path -LiteralPath $destination) { Write-Host 'Đã có .env. Giữ lại cấu hình hiện tại.'; return }
$rows = @('WEB_PORT=8080')
if (Get-NetTCPConnection -State Listen -LocalPort 8080 -ErrorAction SilentlyContinue) { $rows = @('WEB_PORT=18080') }
foreach ($name in 'DB_PASSWORD','REPORTER_PASSWORD','OFFICER_PASSWORD','FAMILY_PASSWORD','SECOND_FAMILY_PASSWORD') {
    $bytes = New-Object byte[] 24
    $rng = [Security.Cryptography.RandomNumberGenerator]::Create()
    try { $rng.GetBytes($bytes) } finally { $rng.Dispose() }
    $rows += "$name=$([Convert]::ToBase64String($bytes))"
}
[IO.File]::WriteAllLines($destination, $rows)
Write-Host 'Đã tạo .env riêng cho bản demo.'
