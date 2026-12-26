@echo off
title Navidrome Edge - Desktop Mode
powershell -NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -Command "$c = (Get-Content -LiteralPath '%~f0' -Raw) -split ('#PS_' + 'START#'); Invoke-Expression $c[1]"
exit /b
#PS_START#
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Windows.Forms

$baseDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$widgetDir = Join-Path $baseDir 'NavidromeEdgeWidget'
if (-not (Test-Path (Join-Path $widgetDir 'index.html'))) {
    $widgetDir = Join-Path (Split-Path -Parent $baseDir) 'NavidromeEdgeWidget'
}
if (-not (Test-Path (Join-Path $widgetDir 'index.html'))) {
    [System.Windows.Forms.MessageBox]::Show("NavidromeEdgeWidget folder not found next to this launcher.", "Navidrome Edge")
    exit 1
}

# Pick Corsair XENEON EDGE (2560x720) -> ultrawide secondary -> secondary -> primary
$screens = [System.Windows.Forms.Screen]::AllScreens
$target = $screens | Where-Object { ($_.Bounds.Width -eq 2560 -and $_.Bounds.Height -eq 720) -or ($_.Bounds.Width -eq 720 -and $_.Bounds.Height -eq 2560) } | Select-Object -First 1
if (-not $target) { $target = $screens | Where-Object { -not $_.Primary -and $_.Bounds.Height -gt 0 -and ($_.Bounds.Width / $_.Bounds.Height) -ge 2.8 } | Select-Object -First 1 }
if (-not $target) { $target = $screens | Where-Object { -not $_.Primary } | Select-Object -First 1 }
if (-not $target) { $target = [System.Windows.Forms.Screen]::PrimaryScreen }

# Find Microsoft Edge or Google Chrome
$browser = @(
    'C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe',
    'C:\Program Files\Microsoft\Edge\Application\msedge.exe',
    'C:\Program Files\Google\Chrome\Application\chrome.exe',
    'C:\Program Files (x86)\Google\Chrome\Application\chrome.exe'
) | Where-Object { Test-Path $_ } | Select-Object -First 1

if (-not $browser) {
    [System.Windows.Forms.MessageBox]::Show("Microsoft Edge or Google Chrome is required.", "Navidrome Edge")
    exit 1
}

# Start lightweight local static server on a free loopback port (127.0.0.1 only, no firewall prompt)
$tcp = New-Object System.Net.Sockets.TcpListener([System.Net.IPAddress]::Loopback, 0)
$tcp.Start()
$port = $tcp.LocalEndpoint.Port
$tcp.Stop()

$prefix = "http://127.0.0.1:$port/"
$listener = New-Object System.Net.HttpListener
$listener.Prefixes.Add($prefix)
$listener.Start()

$profileDir = Join-Path $env:LOCALAPPDATA 'NavidromeEdge\BrowserProfile'
New-Item -ItemType Directory -Path $profileDir -Force | Out-Null

$b = $target.Bounds
$args = @(
    "--app=${prefix}index.html",
    "--user-data-dir=`"$profileDir`"",
    "--window-position=$($b.X),$($b.Y)",
    "--window-size=$($b.Width),$($b.Height)",
    "--start-fullscreen",
    "--autoplay-policy=no-user-gesture-required",
    "--no-first-run",
    "--no-default-browser-check"
)

$proc = Start-Process -FilePath $browser -ArgumentList $args -PassThru

$mime = @{
    '.html' = 'text/html; charset=utf-8'
    '.js'   = 'application/javascript; charset=utf-8'
    '.css'  = 'text/css; charset=utf-8'
    '.svg'  = 'image/svg+xml'
    '.json' = 'application/json; charset=utf-8'
    '.png'  = 'image/png'
    '.jpg'  = 'image/jpeg'
    '.ico'  = 'image/x-icon'
}

try {
    $async = $listener.BeginGetContext($null, $null)
    while (-not $proc.HasExited) {
        if ($async.AsyncWaitHandle.WaitOne(250)) {
            $ctx = $listener.EndGetContext($async)
            $async = $listener.BeginGetContext($null, $null)
            try {
                $rel = [Uri]::UnescapeDataString($ctx.Request.Url.AbsolutePath.TrimStart('/'))
                if ([string]::IsNullOrWhiteSpace($rel)) { $rel = 'index.html' }
                $full = [System.IO.Path]::GetFullPath((Join-Path $widgetDir $rel))
                $rootFull = [System.IO.Path]::GetFullPath($widgetDir)
                if ($full.StartsWith($rootFull, [StringComparison]::OrdinalIgnoreCase) -and (Test-Path $full -PathType Leaf)) {
                    $ext = [System.IO.Path]::GetExtension($full).ToLowerInvariant()
                    $ctx.Response.ContentType = if ($mime.ContainsKey($ext)) { $mime[$ext] } else { 'application/octet-stream' }
                    $ctx.Response.Headers.Add('Cache-Control', 'no-cache')
                    $bytes = [System.IO.File]::ReadAllBytes($full)
                    $ctx.Response.ContentLength64 = $bytes.Length
                    $ctx.Response.OutputStream.Write($bytes, 0, $bytes.Length)
                } else {
                    $ctx.Response.StatusCode = 404
                }
            } catch {
                $ctx.Response.StatusCode = 500
            } finally {
                $ctx.Response.OutputStream.Close()
            }
        }
    }
} finally {
    try { $listener.Stop() } catch {}
    try { $listener.Close() } catch {}
}
