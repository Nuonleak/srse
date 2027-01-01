@echo off
title CSL Dictionary - Deploy to Vercel
color 0A

echo.
echo ============================================================
echo   CSL DICTIONARY - DEPLOY TO VERCEL
echo ============================================================
echo.

:: Check if git is installed
git --version >nul 2>&1
if errorlevel 1 (
    echo [!] Git is not installed!
    echo [!] Please install Git from: https://git-scm.com/download/win
    echo [!] Then restart PowerShell and run this script again.
    pause
    exit /b 1
)

echo [1/6] Checking GitHub remote...
git remote -v | findstr "origin" >nul 2>&1
if errorlevel 1 (
    echo [!] GitHub remote not found. Adding origin...
    git remote add origin https://github.com/Nuonleak/srse.git
    echo [✓] Remote added
) else (
    echo [✓] Remote already configured
)

echo [2/6] Staging all changes...
git add .

echo [3/6] Committing changes...
git commit -m "Deploy CSL Dictionary to Vercel" >nul 2>&1
if errorlevel 1 (
    echo [!] Nothing to commit or commit failed (may already be committed)
)

echo [4/6] Setting master branch...
git branch -M master >nul 2>&1

echo [5/6] Pushing to GitHub...
git push -u origin master
if errorlevel 1 (
    echo [!] Push failed! 
    echo [!] You may need to authenticate with GitHub.
    echo [!] Use a Personal Access Token from: https://github.com/settings/tokens
    pause
    exit /b 1
)
echo [✓] Pushed to GitHub successfully!

echo [6/6] Deployment instructions...
echo.
echo ============================================================
echo   CODE PUSHED TO GITHUB! NOW DEPLOY ON VERCEL:
echo ============================================================
echo.
echo   1. Go to: https://vercel.com
echo   2. Sign up with GitHub
echo   3. Click "Add New" -> "Project"
echo   4. Import: Nuonleak/srse
echo   5. Framework: Other
echo   6. Build Command: (leave empty)
echo   7. Output Directory: . (just a dot)
echo   8. Click "Deploy"
echo.
echo   Your site will be at: https://srse.vercel.app
echo.
echo   Test API at: https://srse.vercel.app/api/categories
echo ============================================================
pause