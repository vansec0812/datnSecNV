# Phục hồi một bản sao lưu vào dự án Compose chỉ định. Mặc định từ chối nếu nơi nhận đã có dữ liệu.
param([Parameter(Mandatory)][string]$BanSao, [Parameter(Mandatory)][string]$Project, [switch]$GhiDe)
$ErrorActionPreference = 'Stop'
function Invoke-Compose { & docker compose -p $Project @args; if ($LASTEXITCODE -ne 0) { throw "Lệnh docker compose $($args[0]) bị lỗi." } }
$dir = (Resolve-Path $BanSao).Path
$manifest = [IO.File]::ReadAllText((Join-Path $dir 'manifest.json')) | ConvertFrom-Json
if ((Get-FileHash (Join-Path $dir 'venha.dump') -Algorithm SHA256).Hash -ne $manifest.venha_dump -or
    (Get-FileHash (Join-Path $dir 'files.tgz') -Algorithm SHA256).Hash -ne $manifest.files_tgz) { throw 'Bản sao lưu đã bị thay đổi, dừng phục hồi.' }
Push-Location (Join-Path $PSScriptRoot '..')
try {
    Invoke-Compose up -d --wait db
    $tables = Invoke-Compose exec -T db psql -U venha -d venha -tAc "select count(*) from information_schema.tables where table_schema='public'"
    if ([int]"$tables".Trim() -gt 0) {
        if (-not $GhiDe) { throw "Dự án $Project đã có dữ liệu. Thêm -GhiDe nếu chắc chắn muốn thay toàn bộ." }
        Invoke-Compose stop api
        Invoke-Compose exec -T db psql -q -U venha -d venha -v ON_ERROR_STOP=1 -c 'drop schema public cascade' -c 'create schema public'
    }
    Invoke-Compose cp (Join-Path $dir 'venha.dump') db:/tmp/venha.dump
    Invoke-Compose exec -T db pg_restore -U venha -d venha --no-owner --exit-on-error /tmp/venha.dump
    Invoke-Compose exec -T db rm -f /tmp/venha.dump
    Invoke-Compose run --rm --no-deps -T -v "${dir}:/sao-luu:ro" --entrypoint sh api -c 'rm -rf /data/files/* && tar -C /data -xzf /sao-luu/files.tgz'
    Invoke-Compose up -d --wait --no-deps api
    $ids = Invoke-Compose exec -T db psql -U venha -d venha -tAc 'select id from attachment'
    $files = Invoke-Compose exec -T api ls /data/files
    $counts = Invoke-Compose exec -T db psql -U venha -d venha -tAc "select (select count(*) from case_file)||','||(select count(*) from case_event)||','||(select count(*) from attachment)"
} finally { Pop-Location }
$missing = @($ids | Where-Object { $_ -and $files -notcontains $_ })
if ($missing.Count) { throw "Thiếu $($missing.Count) tệp đính kèm sau phục hồi." }
Write-Host "Đã phục hồi vào $Project. Hồ sơ, mốc lịch sử, tệp: $counts"
