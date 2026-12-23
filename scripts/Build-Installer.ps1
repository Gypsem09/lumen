[CmdletBinding()]
param([string]$OutputPath = (Join-Path $PSScriptRoot '../../lumen-v1.2.1-windows-setup.exe'))
$ErrorActionPreference = 'Stop'
$root = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$build = (New-Item -ItemType Directory -Path (Join-Path $env:TEMP ('lumen-installer-' + [guid]::NewGuid()))).FullName
$output = [IO.Path]::GetFullPath($OutputPath)
$helper = & (Join-Path $PSScriptRoot 'Build-Bridge.ps1') -OutputDirectory $build
$zip = Join-Path $build 'LumenExtension.zip'
Compress-Archive -Path (Join-Path $root 'Lumen') -DestinationPath $zip
$compiler = Join-Path $env:WINDIR 'Microsoft.NET/Framework64/v4.0.30319/csc.exe'
if (!(Test-Path -LiteralPath $compiler)) { $compiler = Join-Path $env:WINDIR 'Microsoft.NET/Framework/v4.0.30319/csc.exe' }
& $compiler /nologo /target:winexe /optimize+ /reference:System.Windows.Forms.dll /reference:System.Web.Extensions.dll /reference:System.IO.Compression.dll /reference:System.IO.Compression.FileSystem.dll "/out:$output" "/resource:$zip,LumenExtension.zip" "/resource:$helper,LumenHost.exe" "/resource:$build/limits.json,limits.json" (Join-Path $PSScriptRoot 'LumenSetup.cs')
if ($LASTEXITCODE -ne 0) { throw "Installer compilation failed with exit code $LASTEXITCODE." }
Write-Output $output
