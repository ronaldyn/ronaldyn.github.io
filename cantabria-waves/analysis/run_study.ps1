# Runs every test shown on the website. Reads the course data only; writes results.json beside this script.
param([string]$Data='D:\MODULE8\02_Statistical_downscaling')
$src=(Get-Content "$PSScriptRoot\MatReader.cs" -Raw)+"`n"+(Get-Content "$PSScriptRoot\Study.cs" -Raw)
$u=[regex]::Matches($src,'using [\w\.]+;')|ForEach-Object Value|Sort-Object -Unique; $src=($u -join "`n")+"`n"+($src -replace 'using [\w\.]+;','')
Add-Type -TypeDefinition $src -ReferencedAssemblies System.Core
[Study]::Go($Data,"$PSScriptRoot\results.json")
