[CmdletBinding()]
param(
 [Parameter(Mandatory)][ValidatePattern('^[a-p]{32}$')][string]$ExtensionId,
 [string]$OutputDirectory = (Join-Path $env:LOCALAPPDATA 'LumenReleaseBridge'),
 [switch]$BuildOnly,
 [switch]$UseChromeRegistryFallback
)
$ErrorActionPreference = 'Stop'
$exe = & (Join-Path $PSScriptRoot 'Build-Bridge.ps1') -OutputDirectory $OutputDirectory
$hostName = 'com.lumen.release_cli'
$manifest = Join-Path (Split-Path -Parent $exe) "$hostName.json"
@{
 name=$hostName
 description='Lumen Antigravity native helper'
 path=$exe
 type='stdio'
 allowed_origins=@("chrome-extension://$ExtensionId/")
} | ConvertTo-Json | Set-Content -LiteralPath $manifest -Encoding Ascii
if (!$BuildOnly) {
 $roots = @('HKCU:\Software\BraveSoftware\Brave-Browser\NativeMessagingHosts')
 if ($UseChromeRegistryFallback) { $roots += 'HKCU:\Software\Google\Chrome\NativeMessagingHosts' }
 foreach ($root in $roots) {
  $key = Join-Path $root $hostName
  New-Item -Path $key -Force | Out-Null
  Set-Item -LiteralPath $key -Value $manifest
 }
}
Write-Output $manifest
