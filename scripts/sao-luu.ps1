# Sao lưu cơ sở dữ liệu và tệp đính kèm của bản đang chạy. Bản sao chứa toàn bộ hồ sơ và không được mã hóa.
param([string]$Project = 've-nha', [string]$ThuMuc = (Join-Path $PSScriptRoot '../sao-luu'))
$ErrorActionPreference = 'Stop'
function Invoke-Compose { & docker compose -p $Project @args; if ($LASTEXITCODE -ne 0) { throw "Lệnh docker compose $($args[0]) bị lỗi." } }
$dir = Join-Path $ThuMuc (Get-Date -Format 'yyyyMMdd-HHmmss')
New-Item -ItemType Directory -Force $dir | Out-Null
$dir = (Resolve-Path $dir).Path
Push-Location (Join-Path $PSScriptRoot '..')
try {
    # Cơ sở dữ liệu trước, tệp sau: mọi tệp được nhắc trong cơ sở dữ liệu chắc chắn có trong bản sao.
    Invoke-Compose exec -T db pg_dump -U venha -d venha -Fc -f /tmp/venha.dump
    Invoke-Compose cp db:/tmp/venha.dump (Join-Path $dir 'venha.dump')
    Invoke-Compose exec -T db rm /tmp/venha.dump
    Invoke-Compose exec -T api tar -C /data -czf /tmp/files.tgz files
    Invoke-Compose cp api:/tmp/files.tgz (Join-Path $dir 'files.tgz')
    Invoke-Compose exec -T api rm /tmp/files.tgz
    $counts = Invoke-Compose exec -T db psql -U venha -d venha -tAc "select (select count(*) from case_file)||','||(select count(*) from case_event)||','||(select count(*) from attachment)"
} finally { Pop-Location }
@{
    thoi_diem = (Get-Date).ToString('o')
    so_luong = "$counts".Trim()
    venha_dump = (Get-FileHash (Join-Path $dir 'venha.dump') -Algorithm SHA256).Hash
    files_tgz = (Get-FileHash (Join-Path $dir 'files.tgz') -Algorithm SHA256).Hash
} | ConvertTo-Json | Out-File (Join-Path $dir 'manifest.json') -Encoding utf8
Write-Host "Đã sao lưu vào $dir"
Write-Host "Hồ sơ, mốc lịch sử, tệp: $counts"
