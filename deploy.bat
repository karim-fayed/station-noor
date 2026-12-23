@echo off
echo Starting deployment process...

echo Adding all files to git...
git add .

echo Checking git status...
git status

echo Committing changes...
git commit -m "fix: comprehensive deployment fixes - error boundary, diagnostics, package.json issues"

echo Pushing to remote...
git push origin main

echo Deployment process completed!
pause
