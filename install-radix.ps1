# PowerShell script to install missing @radix-ui packages

# Ensure you're in the correct project folder
if (!(Test-Path "./package.json")) {
    Write-Error "package.json not found. Please run this script from the root of your project."
    exit 1
}

# List of Radix UI packages used in the project
$radixPackages = @(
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

Write-Host "🔍 Checking and installing missing Radix UI packages..." -ForegroundColor Cyan

foreach ($pkg in $radixPackages) {
    Write-Host "`n📦 Installing $pkg..." -ForegroundColor Yellow
    try {
        npm install $pkg | Out-Null
        Write-Host "✅ Installed $pkg" -ForegroundColor Green
    }
    catch {
        Write-Host "❌ Failed to install $pkg" -ForegroundColor Red
    }
}

Write-Host "`n🚀 Done installing Radix UI packages." -ForegroundColor Cyan
Write-Host "🛠️ Now you can try running: npm run build" -ForegroundColor Cyan
