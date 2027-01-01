param(
    [string]$Root = (Resolve-Path (Join-Path $PSScriptRoot "..\..\..\..")).Path
)

$ErrorActionPreference = "Stop"
$hasError = $false

Write-Host "=== Validating KSL Project at $Root ===" -ForegroundColor Cyan

# 1. Validate index.html tag balance
$htmlPath = Join-Path $Root "index.html"
if (Test-Path $htmlPath) {
    $c = [System.IO.File]::ReadAllText($htmlPath)
    $divOpen = ([regex]::Matches($c, '<div\b')).Count
    $divClose = ([regex]::Matches($c, '</div>')).Count
    $btnOpen = ([regex]::Matches($c, '<button\b')).Count
    $btnClose = ([regex]::Matches($c, '</button>')).Count
    $secOpen = ([regex]::Matches($c, '<section\b')).Count
    $secClose = ([regex]::Matches($c, '</section>')).Count

    Write-Host "index.html -> div: $divOpen/$divClose | button: $btnOpen/$btnClose | section: $secOpen/$secClose"
    if ($divOpen -ne $divClose -or $btnOpen -ne $btnClose -or $secOpen -ne $secClose) {
        Write-Host "ERROR: Unbalanced HTML tags in index.html!" -ForegroundColor Red
        $hasError = $true
    }
} else {
    Write-Host "WARNING: index.html not found at $htmlPath" -ForegroundColor Yellow
}

# 2. Validate JS files bracket/paren/brace balance
foreach ($rel in @("js\app.js", "js\data.js")) {
    $jsPath = Join-Path $Root $rel
    if (Test-Path $jsPath) {
        $text = [System.IO.File]::ReadAllText($jsPath)
        $openBraces = 0; $closeBraces = 0
        $openParens = 0; $closeParens = 0
        $openBrackets = 0; $closeBrackets = 0

        foreach ($ch in $text.ToCharArray()) {
            switch ($ch) {
                '{' { $openBraces++ }
                '}' { $closeBraces++ }
                '(' { $openParens++ }
                ')' { $closeParens++ }
                '[' { $openBrackets++ }
                ']' { $closeBrackets++ }
            }
        }

        Write-Host "$rel -> Braces: $openBraces/$closeBraces | Parens: $openParens/$closeParens | Brackets: $openBrackets/$closeBrackets"
        if ($openBraces -ne $closeBraces -or $openParens -ne $closeParens -or $openBrackets -ne $closeBrackets) {
            Write-Host "ERROR: Unbalanced delimiters in $rel!" -ForegroundColor Red
            $hasError = $true
        }
    } else {
        Write-Host "WARNING: $rel not found at $jsPath" -ForegroundColor Yellow
    }
}

if ($hasError) {
    exit 1
}

Write-Host "ALL CHECKS PASSED." -ForegroundColor Green
exit 0
