# Windows 11 PowerShell helper: initializes Git and pushes to GitHub
$ErrorActionPreference = "Stop"
$RepoUrl = "https://github.com/sivins/Shadowrun-dadreed-dec2026.git"

if (-not (Test-Path ".git")) {
    git init
}

git branch -M main
git add .
git commit -m "Initial commit: Shadowrun 5E Neo-Tokyo battle tracker & Heroku app"

$existingRemote = git remote
if ($existingRemote -contains "origin") {
    git remote set-url origin $RepoUrl
} else {
    git remote add origin $RepoUrl
}

Write-Host "Pushing main branch to $RepoUrl ..." -ForegroundColor Cyan
git push -u origin main
Write-Host "Done! Repo is live at $RepoUrl" -ForegroundColor Green
