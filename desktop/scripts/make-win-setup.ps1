param(
  [string]$EngineDist = "C:\Users\AYASCELL\Documents\project\new-browser\desktop\engine\obj-x86_64-pc-windows-msvc\dist",
  [string]$OutDir = "C:\Users\AYASCELL\Documents\project\new-browser\desktop\dist",
  [string]$Version = ""
)

$ErrorActionPreference = "Stop"

if ([string]::IsNullOrWhiteSpace($Version)) {
  $versionFile = Join-Path $PSScriptRoot "..\VERSION"
  if (Test-Path $versionFile) {
    $Version = (Get-Content -Path $versionFile -Raw -Encoding UTF8).Trim()
  }
  if ([string]::IsNullOrWhiteSpace($Version)) {
    $Version = "0.1.0.2"
  }
}

$sevenZip = "C:\mozilla-build\bin\7z.exe"
if (-not (Test-Path $sevenZip)) {
  throw "7z.exe not found at $sevenZip"
}

$srcZip = Get-ChildItem $EngineDist -Filter "firefox-*.win64.zip" | Sort-Object LastWriteTime -Descending | Select-Object -First 1
if (-not $srcZip) {
  throw "Packaged zip (firefox-*.win64.zip) not found in $EngineDist"
}
Write-Host "Source package: $($srcZip.FullName) ($([math]::Round($srcZip.Length/1MB, 2)) MB)"

New-Item -ItemType Directory -Force -Path $OutDir | Out-Null
$outZip = Join-Path $OutDir "AYASCELL-Browser-$Version-Win64-Setup.zip"
$stageRoot = Join-Path $OutDir "_stage_setup_$Version"
if (Test-Path $stageRoot) {
  Remove-Item $stageRoot -Recurse -Force
}
New-Item -ItemType Directory -Force -Path $stageRoot | Out-Null

# 1. Extract Firefox/AYASCELL build into stageRoot\app
$extractTmp = Join-Path $stageRoot "_extract"
New-Item -ItemType Directory -Force -Path $extractTmp | Out-Null
& $sevenZip x $srcZip.FullName "-o$extractTmp" -y | Out-Null
if ($LASTEXITCODE -ne 0) {
  throw "7z extract failed with code $LASTEXITCODE"
}

$appSrc = Join-Path $extractTmp "firefox"
if (-not (Test-Path (Join-Path $appSrc "firefox.exe"))) {
  $appSrc = $extractTmp
}
$appDir = Join-Path $stageRoot "app"
Move-Item -Path $appSrc -Destination $appDir
Remove-Item $extractTmp -Recurse -Force -ErrorAction SilentlyContinue

# 1b. Overlay distribution/ and Windows chrome icons omitted by upstream package-manifest.in
$binDir = Join-Path $EngineDist "bin"
$distSrc = Join-Path $binDir "distribution"
$iconsSrc = Join-Path $binDir "browser\chrome\icons\default"
if (Test-Path $distSrc) {
  Copy-Item -Path $distSrc -Destination (Join-Path $appDir "distribution") -Recurse -Force
}
if (Test-Path $iconsSrc) {
  $iconsDst = Join-Path $appDir "browser\chrome\icons\default"
  New-Item -ItemType Directory -Force -Path $iconsDst | Out-Null
  Copy-Item -Path (Join-Path $iconsSrc "*") -Destination $iconsDst -Recurse -Force
}

# 2. Verify required packaged AYASCELL files
$required = @(
  "firefox.exe",
  "browser\chrome\icons\default\main-window.ico",
  "browser\chrome\icons\default\pbmode.ico",
  "distribution\policies.json",
  "distribution\extensions\uBlock0@raymondhill.net.xpi",
  "distribution\extensions\langpack-tr@firefox.mozilla.org.xpi"
)
foreach ($rel in $required) {
  $full = Join-Path $appDir $rel
  if (-not (Test-Path $full)) {
    throw "Missing required packaged file: $rel"
  }
}
Write-Host "All required packaged files verified."

# 3. Write UAC-free installer, uninstaller, and README (UTF-8 CRLF)
$installCmd = @'
@echo off
chcp 65001 >nul
setlocal
set "SRC=%~dp0app"
set "DEST=%LOCALAPPDATA%\AYASCELL\AYASCELL Browser"

echo.
echo   AYASCELL Browser Kurulumu
echo   -------------------------
echo.
if not exist "%SRC%\firefox.exe" (
  echo [HATA] "app\firefox.exe" bulunamadi. Lutfen once ZIP dosyasini tamamen klasore cikarin!
  echo.
  pause
  exit /b 1
)

echo [1/4] Acik AYASCELL Browser kontrol ediliyor...
powershell -NoProfile -ExecutionPolicy Bypass -Command ^
  "$d = [Environment]::ExpandEnvironmentVariables('%DEST%').ToLowerInvariant();" ^
  "Get-CimInstance Win32_Process -Filter \"Name='firefox.exe'\" | Where-Object { $_.ExecutablePath -and $_.ExecutablePath.ToLowerInvariant().StartsWith($d) } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }"

echo [2/4] Dosyalar kopyalaniyor: "%DEST%"
if not exist "%DEST%" mkdir "%DEST%"
robocopy "%SRC%" "%DEST%" /MIR /NFL /NDL /NJH /NJS /NP >nul
if errorlevel 8 (
  echo [HATA] Dosya kopyalama basarisiz oldu.
  pause
  exit /b 1
)
copy /Y "%~dp0AYASCELL-Kaldir.cmd" "%DEST%\AYASCELL-Kaldir.cmd" >nul

echo [3/4] Masaustu ve Baslat Menusu kisayollari olusturuluyor...
powershell -NoProfile -ExecutionPolicy Bypass -Command ^
  "$dest = [Environment]::ExpandEnvironmentVariables('%DEST%');" ^
  "$exe = Join-Path $dest 'firefox.exe';" ^
  "$ico = Join-Path $dest 'browser\chrome\icons\default\main-window.ico';" ^
  "$uninst = Join-Path $dest 'AYASCELL-Kaldir.cmd';" ^
  "$wsh = New-Object -ComObject WScript.Shell;" ^
  "$targets = @([Environment]::GetFolderPath('Desktop'), [Environment]::GetFolderPath('Programs'));" ^
  "foreach ($dir in $targets) {" ^
  "  $lnk = $wsh.CreateShortcut((Join-Path $dir 'AYASCELL Browser.lnk'));" ^
  "  $lnk.TargetPath = $exe;" ^
  "  $lnk.WorkingDirectory = $dest;" ^
  "  $lnk.IconLocation = ($ico + ',0');" ^
  "  $lnk.Description = 'AYASCELL Browser';" ^
  "  $lnk.Save();" ^
  "}" ^
  "$reg = 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\AYASCELLBrowser';" ^
  "New-Item -Path $reg -Force | Out-Null;" ^
  "Set-ItemProperty -Path $reg -Name 'DisplayName' -Value 'AYASCELL Browser';" ^
  "Set-ItemProperty -Path $reg -Name 'DisplayVersion' -Value '__VERSION__';" ^
  "Set-ItemProperty -Path $reg -Name 'Publisher' -Value 'AYASCELL';" ^
  "Set-ItemProperty -Path $reg -Name 'InstallLocation' -Value $dest;" ^
  "Set-ItemProperty -Path $reg -Name 'DisplayIcon' -Value ($ico + ',0');" ^
  "Set-ItemProperty -Path $reg -Name 'UninstallString' -Value ('cmd.exe /c \"' + $uninst + '\"');" ^
  "Set-ItemProperty -Path $reg -Name 'NoModify' -Value 1 -Type DWord;" ^
  "Set-ItemProperty -Path $reg -Name 'NoRepair' -Value 1 -Type DWord;"

echo [4/4] Kurulum tamamlandi! AYASCELL Browser baslatiliyor...
start "" "%DEST%\firefox.exe"
echo.
timeout /t 3 >nul
exit /b 0
'@

$uninstallCmd = @'
@echo off
chcp 65001 >nul
setlocal
set "DEST=%LOCALAPPDATA%\AYASCELL\AYASCELL Browser"

echo.
echo   AYASCELL Browser Kaldirma
echo   -------------------------
echo.
echo [1/3] AYASCELL Browser kapatiliyor...
powershell -NoProfile -ExecutionPolicy Bypass -Command ^
  "$d = [Environment]::ExpandEnvironmentVariables('%DEST%').ToLowerInvariant();" ^
  "Get-CimInstance Win32_Process -Filter \"Name='firefox.exe'\" | Where-Object { $_.ExecutablePath -and $_.ExecutablePath.ToLowerInvariant().StartsWith($d) } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }"

echo [2/3] Kisayollar ve kayit defteri temizleniyor...
powershell -NoProfile -ExecutionPolicy Bypass -Command ^
  "$dt = Join-Path ([Environment]::GetFolderPath('Desktop')) 'AYASCELL Browser.lnk';" ^
  "$sm = Join-Path ([Environment]::GetFolderPath('Programs')) 'AYASCELL Browser.lnk';" ^
  "Remove-Item $dt, $sm -Force -ErrorAction SilentlyContinue;" ^
  "Remove-Item 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\AYASCELLBrowser' -Recurse -Force -ErrorAction SilentlyContinue;"

echo [3/3] Uygulama dosyalari siliniyor...
start "" /b cmd /c "timeout /t 2 >nul & rmdir /s /q "%DEST%""
echo.
echo AYASCELL Browser basariyla kaldirildi.
echo Not: Kullanici profilleri (%APPDATA%\Mozilla\Firefox\AYASCELL) guvenlik icin korundu.
echo.
pause
exit /b 0
'@

$readmeTxt = @'
AYASCELL Browser __VERSION__ (Windows 10/11 x64 — Cevrimdisi Kurulum)
================================================================

1. Bu ZIP dosyasini once bir klasore tamamen cikarin (sag tik -> Tumunu Ayikla).
2. "AYASCELL-Kurulum.cmd" dosyasina cift tiklayin. (Yonetici izni istemez.)
3. Masaustunde ve Baslat Menusunde AYASCELL Browser kisayolu olusur ve tarayici acilir.
4. Kaldirmak icin Windows Ayarlar -> Uygulamalar -> AYASCELL Browser yolunu
   veya kurulum klasorundeki "AYASCELL-Kaldir.cmd" dosyasini kullanabilirsiniz.
5. Not: Isterseniz kurmadan "app\firefox.exe" dosyasindan dogrudan da acabilirsiniz.
   Internet baglantisi gerekmez; Turkce dil paketi ve uBlock Origin icindedir.
'@

$utf8NoBom = New-Object System.Text.UTF8Encoding($false)
[System.IO.File]::WriteAllText((Join-Path $stageRoot "AYASCELL-Kurulum.cmd"), (($installCmd -replace "__VERSION__", $Version) -replace "`r?`n", "`r`n"), $utf8NoBom)
[System.IO.File]::WriteAllText((Join-Path $stageRoot "AYASCELL-Kaldir.cmd"), ($uninstallCmd -replace "`r?`n", "`r`n"), $utf8NoBom)
[System.IO.File]::WriteAllText((Join-Path $stageRoot "OKU-BENI.txt"), (($readmeTxt -replace "__VERSION__", $Version) -replace "`r?`n", "`r`n"), $utf8NoBom)

# 4. Compress to final Setup ZIP
if (Test-Path $outZip) {
  Remove-Item $outZip -Force
}
Push-Location $stageRoot
try {
  & $sevenZip a -tzip -mx=7 $outZip "app" "AYASCELL-Kurulum.cmd" "AYASCELL-Kaldir.cmd" "OKU-BENI.txt" | Out-Null
  if ($LASTEXITCODE -ne 0) {
    throw "7z archive creation failed with code $LASTEXITCODE"
  }
} finally {
  Pop-Location
}

$finalSize = [math]::Round((Get-Item $outZip).Length / 1MB, 2)
Write-Host "CREATED: $outZip ($finalSize MB)"
Write-Host "STAGE_DIR: $stageRoot"
