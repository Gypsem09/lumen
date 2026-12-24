[CmdletBinding()]
param(
 [ValidatePattern('^[a-p]{32}$')][string]$ExtensionId,
 [string]$OutputDirectory = (Join-Path $env:LOCALAPPDATA 'LumenReleaseBridge'),
 [switch]$BuildOnly,
 [switch]$UseChromeRegistryFallback = $true
)
$ErrorActionPreference = 'Stop'
if (!$ExtensionId) {
 $extensionManifest = Get-Content -Raw -LiteralPath (Join-Path $PSScriptRoot '../Lumen/manifest.json') | ConvertFrom-Json
 if (!$extensionManifest.key) {
  throw 'The extension manifest has no fixed key. Use the official ZIP or pass -ExtensionId with the ID shown in Brave.'
 }
 $sha = [Security.Cryptography.SHA256]::Create()
 try { $hash = $sha.ComputeHash([Convert]::FromBase64String($extensionManifest.key)) }
 finally { $sha.Dispose() }
 $hex = [BitConverter]::ToString($hash, 0, 16).Replace('-', '').ToLowerInvariant()
 $alphabet = 'abcdefghijklmnop'
 $ExtensionId = -join ($hex.ToCharArray() | ForEach-Object { $alphabet[[Convert]::ToInt32([string]$_, 16)] })
}
if (!$BuildOnly) {
 $cli = Join-Path $env:LOCALAPPDATA 'agy/bin/agy.exe'
 if (!(Test-Path -LiteralPath $cli -PathType Leaf)) {
  throw "Google Antigravity CLI was not found at '$cli'. Install it from https://antigravity.google/ and run this command again."
 }
}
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
