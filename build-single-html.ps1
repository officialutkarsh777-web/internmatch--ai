$Root = $PSScriptRoot
$HtmlPath = Join-Path $Root "index.html"
$OutPath = Join-Path $Root "internmatch-ai.html"

$Html = [System.IO.File]::ReadAllText($HtmlPath, [System.Text.Encoding]::UTF8)
$Css = [System.IO.File]::ReadAllText((Join-Path $Root "assets\css\styles.css"), [System.Text.Encoding]::UTF8)

$JsFiles = @(
  "assets\js\data.js",
  "assets\js\storage.js",
  "assets\js\matcher.js",
  "assets\js\app.js"
)

$JsBundle = ($JsFiles | ForEach-Object {
  $Content = [System.IO.File]::ReadAllText((Join-Path $Root $_), [System.Text.Encoding]::UTF8)
  $Content -replace '</script>', '<\/script>'
}) -join "`n`n"

$CssTarget = '  <link rel="stylesheet" href="assets/css/styles.css" />'
if (-not $Html.Contains($CssTarget)) {
  throw "Could not find stylesheet link tag in index.html"
}
$Html = $Html.Replace($CssTarget, "  <style>`n$Css`n  </style>")

$ScriptsTarget = @'
  <!-- Scripts (ordered, zero external dependencies) -->
  <script defer src="assets/js/data.js"></script>
  <script defer src="assets/js/storage.js"></script>
  <script defer src="assets/js/matcher.js"></script>
  <script defer src="assets/js/app.js"></script>
'@ -replace "`r`n", "`n"

$NormalizedHtml = $Html -replace "`r`n", "`n"
if (-not $NormalizedHtml.Contains($ScriptsTarget)) {
  throw "Could not find script tags block in index.html"
}

$NormalizedHtml = $NormalizedHtml.Replace($ScriptsTarget, "  <!-- Bundled Standalone Scripts -->`n  <script>`n$JsBundle`n  </script>")

[System.IO.File]::WriteAllText($OutPath, $NormalizedHtml, (New-Object System.Text.UTF8Encoding($false)))
Write-Host "Generated standalone single-file HTML: $OutPath ($((Get-Item $OutPath).Length) bytes)"
