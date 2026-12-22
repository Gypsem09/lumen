[CmdletBinding()]
param([string]$OutputDirectory = (Join-Path $env:LOCALAPPDATA 'LumenReleaseBridge'))
$ErrorActionPreference = 'Stop'
$src = Join-Path $PSScriptRoot '../LumenBridge'
$csc = Join-Path $env:WINDIR 'Microsoft.NET/Framework64/v4.0.30319/csc.exe'
if (!(Test-Path -LiteralPath $csc)) { $csc = Join-Path $env:WINDIR 'Microsoft.NET/Framework/v4.0.30319/csc.exe' }
if (!(Test-Path -LiteralPath $csc)) { throw '.NET Framework 4.x C# compiler is missing.' }
$destination = (New-Item -ItemType Directory -Path $OutputDirectory -Force).FullName
$exe = Join-Path $destination 'LumenHost.exe'
& $csc /nologo /target:exe /optimize+ /reference:System.Web.Extensions.dll "/out:$exe" (Join-Path $src 'Lumen.cs')
if ($LASTEXITCODE -ne 0) { throw "Compilation failed with exit code $LASTEXITCODE." }
Copy-Item -LiteralPath (Join-Path $src 'limits.json') -Destination $destination -Force
Write-Output $exe
