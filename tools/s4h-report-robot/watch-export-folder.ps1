param(
  [string]$ConfigPath = "$PSScriptRoot\config.json",
  [int]$TimeoutMinutes = 30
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

function Ensure-Folder {
  param([string]$Path)
  if (-not (Test-Path -LiteralPath $Path)) {
    New-Item -ItemType Directory -Path $Path | Out-Null
  }
}

function Get-ReportDate {
  param([string]$Mode)
  $date = Get-Date
  if ($Mode -eq "yesterday") { $date = $date.AddDays(-1) }
  $date.ToString("yyyy-MM-dd")
}

$config = Read-Config -Path $ConfigPath
Ensure-Folder -Path $config.archiveFolder

if (-not (Test-Path -LiteralPath $config.exportWatchFolder)) {
  throw "Folder eksportu nie istnieje: $($config.exportWatchFolder)"
}

if (Test-Path -LiteralPath $config.posShortcut) {
  Start-Process -FilePath $config.posShortcut
} else {
  Start-Process `
    -FilePath $config.posTargetPath `
    -ArgumentList $config.posArguments `
    -WorkingDirectory $config.posWorkingDirectory
}

$startedAt = Get-Date
$deadline = $startedAt.AddMinutes($TimeoutMinutes)
$knownFiles = @{}
Get-ChildItem -LiteralPath $config.exportWatchFolder -File |
  ForEach-Object { $knownFiles[$_.FullName] = $true }

Write-Host "S4H Chef uruchomiony."
Write-Host "Teraz wygeneruj raport CSV w programie. Skrypt pilnuje folderu: $($config.exportWatchFolder)"
Write-Host "Limit czekania: $TimeoutMinutes min."

while ((Get-Date) -lt $deadline) {
  $candidate = Get-ChildItem -LiteralPath $config.exportWatchFolder -File |
    Where-Object {
      -not $knownFiles.ContainsKey($_.FullName) -and
      $_.Name.ToLower().Contains([string]$config.fileNameContains.ToLower()) -and
      $_.LastWriteTime -ge $startedAt
    } |
    Sort-Object LastWriteTime -Descending |
    Select-Object -First 1

  if ($candidate) {
    Start-Sleep -Seconds 2
    $reportDate = Get-ReportDate -Mode $config.dateMode
    $safeName = $candidate.Name -replace '[^\w\-. ]', '_'
    $target = Join-Path $config.archiveFolder "s4h-$reportDate-$safeName"
    Copy-Item -LiteralPath $candidate.FullName -Destination $target -Force

    $logPath = Join-Path $config.archiveFolder "import-log.csv"
    if (-not (Test-Path -LiteralPath $logPath)) {
      "timestamp;reportDate;source;archivedPath" | Set-Content -LiteralPath $logPath -Encoding UTF8
    }
    """$((Get-Date).ToString("s"))"";""$reportDate"";""$($candidate.FullName)"";""$target""" |
      Add-Content -LiteralPath $logPath -Encoding UTF8

    Write-Host "Zapisano kopie raportu:"
    Write-Host $target
    exit 0
  }

  Start-Sleep -Seconds 3
}

throw "Nie znaleziono nowego CSV w folderze $($config.exportWatchFolder) w czasie $TimeoutMinutes min."
