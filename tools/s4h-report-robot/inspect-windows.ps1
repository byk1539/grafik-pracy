param(
  [string]$ConfigPath = "$PSScriptRoot\config.json"
)

$ErrorActionPreference = "Stop"

function Read-Config {
  param([string]$Path)
  if (-not (Test-Path -LiteralPath $Path)) {
    $example = Join-Path $PSScriptRoot "config.example.json"
    Copy-Item -LiteralPath $example -Destination $Path
  }
  Get-Content -LiteralPath $Path -Raw | ConvertFrom-Json
}

function Start-PosIfNeeded {
  param($Config)
  $running = Get-Process | Where-Object {
    $_.MainWindowTitle -match "S4H|Chef|POS|Gastronomia" -or $_.ProcessName -match "S4H|Chef|Gastronomia"
  }
  if ($running) { return }

  if (Test-Path -LiteralPath $Config.posShortcut) {
    Start-Process -FilePath $Config.posShortcut
  } else {
    Start-Process `
      -FilePath $Config.posTargetPath `
      -ArgumentList $Config.posArguments `
      -WorkingDirectory $Config.posWorkingDirectory
  }
  Start-Sleep -Seconds 8
}

$config = Read-Config -Path $ConfigPath
Start-PosIfNeeded -Config $config

Write-Host ""
Write-Host "Widoczne okna/procesy pasujace do S4H/POS:"
Get-Process |
  Where-Object {
    $_.MainWindowTitle -match "S4H|Chef|POS|Gastronomia|Raport" -or $_.ProcessName -match "S4H|Chef|Gastronomia"
  } |
  Select-Object ProcessName, Id, MainWindowTitle, Path |
  Format-Table -AutoSize

Write-Host ""
Write-Host "Nastepny krok: po zalogowaniu uruchom ten skrypt jeszcze raz, zeby zobaczyc nazwe glownego okna."
