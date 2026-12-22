[CmdletBinding()]
param([Parameter(Mandatory)][uri]$SiteUrl)
$ErrorActionPreference='Stop'
if ($SiteUrl.Scheme -ne 'https') { throw 'Use an HTTPS Picker URL.' }
$src=Join-Path $PSScriptRoot '../LumenPicker'
$files=@('index.html','picker.js','style.css','_headers','config.js')
foreach($name in $files){
 if(!(Test-Path -LiteralPath (Join-Path $src $name))){throw "Missing $name. Copy config.example.js to config.js and configure your own project first."}
}
if ((Get-Content -LiteralPath (Join-Path $src 'config.js') -Raw) -match 'YOUR_'){throw 'Replace the placeholders in config.js first.'}
Write-Output "Deploy only these five files at the root of $SiteUrl"
$files | ForEach-Object { Join-Path (Resolve-Path $src).Path $_ }
