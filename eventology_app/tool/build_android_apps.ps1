# Builds both separate Eventalogy Android apps.
#   customer = clients + admins (entrypoint lib/main.dart)
#   partner  = vendors + venues (entrypoint lib/main_partner.dart)
# Without android/key.properties, release outputs use debug signing and are
# NOT store-ready. Provide key.properties + upload keystore for Play.
param(
    [switch]$IncludeDebug,
    [switch]$IncludeRelease,
    [switch]$IncludeBundle
)

$ErrorActionPreference = "Stop"
$appRoot = Split-Path -Parent $PSScriptRoot
Set-Location $appRoot

if ($IncludeDebug) {
    flutter build apk --debug --no-pub --flavor customer -t lib/main.dart
    flutter build apk --debug --no-pub --flavor partner -t lib/main_partner.dart
}
if ($IncludeRelease) {
    flutter build apk --release --no-pub --flavor customer -t lib/main.dart
    flutter build apk --release --no-pub --flavor partner -t lib/main_partner.dart
}
if ($IncludeBundle) {
    flutter build appbundle --release --no-pub --flavor customer -t lib/main.dart
    flutter build appbundle --release --no-pub --flavor partner -t lib/main_partner.dart
}

Write-Host "Outputs are under build/app/outputs/ (APK) and build/app/outputs/bundle/ (AAB)."
