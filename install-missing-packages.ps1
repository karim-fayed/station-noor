# ============================
# 🔧 Auto-install required npm packages for Vite React project
# ============================

$requiredPackages = @(
  "terser",
  "crypto-js",

  "@radix-ui/react-accordion",
  "@radix-ui/react-alert-dialog",
  "@radix-ui/react-aspect-ratio",
  "@radix-ui/react-avatar",
  "@radix-ui/react-checkbox",
  "@radix-ui/react-collapsible",
  "@radix-ui/react-context-menu",
  "@radix-ui/react-dialog",
  "@radix-ui/react-dropdown-menu",
  "@radix-ui/react-hover-card",
  "@radix-ui/react-label",
  "@radix-ui/react-menubar",
  "@radix-ui/react-navigation-menu",
  "@radix-ui/react-popover",
  "@radix-ui/react-progress",
  "@radix-ui/react-radio-group",
  "@radix-ui/react-scroll-area",
  "@radix-ui/react-select",
  "@radix-ui/react-separator",
  "@radix-ui/react-slider",
  "@radix-ui/react-slot",
  "@radix-ui/react-switch",
  "@radix-ui/react-tabs",
  "@radix-ui/react-toast",
  "@radix-ui/react-toggle-group",
  "@radix-ui/react-toggle",
  "@radix-ui/react-tooltip"
)

# التحقق من وجود package.json
$packageJsonPath = Join-Path $PSScriptRoot "package.json"
if (!(Test-Path $packageJsonPath)) {
  Write-Error "❌ لم يتم العثور على ملف package.json في: $packageJsonPath"
  exit 1
}

# قراءة ملف package.json
$packageJson = Get-Content $packageJsonPath | ConvertFrom-Json

# جلب أسماء الحزم الحالية (keys) فقط من dependencies و devDependencies
$currentPackages = @()
if ($packageJson.PSObject.Properties.Name -contains "dependencies") {
    $currentPackages += $packageJson.dependencies.PSObject.Properties.Name
}
if ($packageJson.PSObject.Properties.Name -contains "devDependencies") {
    $currentPackages += $packageJson.devDependencies.PSObject.Properties.Name
}

# إزالة التكرارات
$currentPackages = $currentPackages | Sort-Object -Unique

# البحث عن الحزم المفقودة
$missingPackages = @()
foreach ($pkg in $requiredPackages) {
  if (-not ($currentPackages -contains $pkg)) {
    $missingPackages += $pkg
  }
}

if ($missingPackages.Count -eq 0) {
  Write-Host "✅ كل الحزم الضرورية مثبتة مسبقًا."
} else {
  Write-Host "`n📦 تثبيت الحزم التالية لأنها غير موجودة:" -ForegroundColor Yellow
  $missingPackages | ForEach-Object { Write-Host " - $_" }

  # تثبيت الحزم المفقودة معًا (كعناصر array)
  npm install $missingPackages --save

  if ($LASTEXITCODE -eq 0) {
    Write-Host "`n🚀 تم التثبيت بنجاح. يمكنك الآن تشغيل: npm run build" -ForegroundColor Green
  } else {
    Write-Error "❌ حدث خطأ أثناء تثبيت الحزم."
  }
}
