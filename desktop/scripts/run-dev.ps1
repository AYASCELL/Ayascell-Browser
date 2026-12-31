param(
  [string]$ProfilePath = "C:\Users\AYASCELL\Documents\project\new-browser\desktop\engine\obj-x86_64-pc-windows-msvc\tmp\ayascell-tr-smoke"
)

$exe = "C:\Users\AYASCELL\Documents\project\new-browser\desktop\engine\obj-x86_64-pc-windows-msvc\dist\bin\firefox.exe"
if (-not (Test-Path $exe)) {
  Write-Error "Build output not found: $exe"
  exit 1
}

# Artifact Build keeps the upstream BuildID constant, so pass -purgecaches on
# dev launches to ensure updated JS/XUL/AboutNewTabRedirector modules always load.
Start-Process -FilePath $exe -ArgumentList '--profile', $ProfilePath, '--no-remote', '-purgecaches'
