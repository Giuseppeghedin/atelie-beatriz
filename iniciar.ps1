$ErrorActionPreference = 'Stop'
node (Join-Path $PSScriptRoot 'server.cjs')
