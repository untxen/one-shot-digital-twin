# All downloads are for installation only. No driver, WSL or system Python changes.
param([string]$Python='python.exe')
$ErrorActionPreference='Stop'
$root = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..\..'))
$homeDir = Join-Path $root '.r03'
[void][IO.Directory]::CreateDirectory($homeDir)
$env:PYTHONUTF8='1'
$env:UV_CACHE_DIR=Join-Path $homeDir 'cache'
$env:UV_HTTP_TIMEOUT='240'
function Invoke-R03Setup {
    param([string]$Exe,[string[]]$Params)
    & $Exe @Params
    if ($LASTEXITCODE -ne 0) { throw "R03 setup failed ($Exe)" }
}
Invoke-R03Setup $Python @('-c',"import sys; assert sys.version_info[:2]==(3,12) and sys.maxsize>2**32, 'Use CPython 3.12 x64'")
$venv=Join-Path $homeDir 'py312'
$py=Join-Path $venv 'Scripts\python.exe'
$uv=Join-Path $homeDir 'uv\bin\uv.exe'
$repo=Join-Path $homeDir 'curobo'
if (!(Test-Path -LiteralPath $py)) {
    Invoke-R03Setup $Python @('-m','venv','--without-pip',$venv)
}
if (!(Test-Path -LiteralPath $uv)) {
    Invoke-R03Setup $Python @('-m','pip','install','--target',(Join-Path $homeDir 'uv'),'uv==0.14.0')
}
if (!(Test-Path -LiteralPath $repo)) {
    Invoke-R03Setup 'git.exe' @('clone','--branch','v0.9.0','--depth','1','https://github.com/NVlabs/curobo.git',$repo)
}
if ((& git.exe -C $repo rev-parse HEAD) -ne '42498cf4e7d0d6fbd4ef9fbcec1243c00c888a83') { throw 'Unexpected cuRobo source version.' }
Invoke-R03Setup $uv @('pip','install','--python',$py,'torch==2.10.0+cu130','torchvision==0.25.0+cu130','--index','https://download.pytorch.org/whl/cu130')
Invoke-R03Setup $uv @('pip','install','--python',$py,$repo,'-r',(Join-Path $PSScriptRoot 'windows.txt'))
& (Join-Path $PSScriptRoot 'vision\download.ps1')
Push-Location $PSScriptRoot
try {
    Invoke-R03Setup $py @('-X','utf8','-c',"from robot import probe; from vision import status; p=probe(); v=status(); print(p,v); assert p['available'] and v['ok']")
} finally { Pop-Location }
Write-Host 'R03 ready. Open Iniciar R03 local.cmd.'
