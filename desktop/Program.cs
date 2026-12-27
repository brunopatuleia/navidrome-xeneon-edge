using System;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Linq;
using System.Net;
using System.Net.Http;
using System.Reflection;
using System.Runtime.CompilerServices;
using System.Runtime.InteropServices;
using System.Text;
using System.Text.RegularExpressions;
using System.Threading.Tasks;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;
using Microsoft.Win32;

namespace NavidromeEdgeDesktop
{
    internal static class Program
    {
        private static string _runtimeBinDir;

        [DllImport("user32.dll")]
        private static extern bool SetProcessDpiAwarenessContext(IntPtr value);

        [STAThread]
        private static void Main()
        {
            try { SetProcessDpiAwarenessContext(new IntPtr(-4)); } catch { } // PerMonitorV2

            // Close any previously running NavidromeEdge instance so WebView2 never hits 0x8007139F lock
            var me = Process.GetCurrentProcess();
            foreach (var p in Process.GetProcesses())
            {
                if (p.Id == me.Id) continue;
                try
                {
                    if (p.ProcessName.StartsWith("NavidromeEdge", StringComparison.OrdinalIgnoreCase))
                    {
                        p.Kill();
                        p.WaitForExit(1500);
                    }
                }
                catch { }
            }

            Application.EnableVisualStyles();
            Application.SetCompatibleTextRenderingDefault(false);

            var appData = Path.Combine(
                Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
                "NavidromeEdge"
            );
            _runtimeBinDir = Path.Combine(appData, "bin");
            var widgetDir = Path.Combine(appData, "widget");

            ExtractEmbeddedAssets(_runtimeBinDir, widgetDir);

            AppDomain.CurrentDomain.AssemblyResolve += (_, args) =>
            {
                var name = new AssemblyName(args.Name).Name + ".dll";
                var candidate = Path.Combine(_runtimeBinDir, name);
                return File.Exists(candidate) ? Assembly.LoadFrom(candidate) : null;
            };

            RunPlayer(appData, widgetDir);
        }

        [MethodImpl(MethodImplOptions.NoInlining)]
        private static void RunPlayer(string appData, string widgetDir)
        {
            Application.Run(new EdgePlayerForm(appData, widgetDir));
        }

        private static void ExtractEmbeddedAssets(string binDir, string widgetDir)
        {
            Directory.CreateDirectory(binDir);
            Directory.CreateDirectory(widgetDir);

            var asm = Assembly.GetExecutingAssembly();
            foreach (var resName in asm.GetManifestResourceNames())
            {
                string targetPath = null;
                if (resName.StartsWith("bin/", StringComparison.OrdinalIgnoreCase))
                {
                    var rel = resName.Substring(4).Replace('/', Path.DirectorySeparatorChar).Replace('\\', Path.DirectorySeparatorChar);
                    targetPath = Path.Combine(binDir, rel);
                }
                else if (resName.StartsWith("widget/", StringComparison.OrdinalIgnoreCase))
                {
                    var rel = resName.Substring(7).Replace('/', Path.DirectorySeparatorChar).Replace('\\', Path.DirectorySeparatorChar);
                    targetPath = Path.Combine(widgetDir, rel);
                }
                if (targetPath == null) continue;

                var parent = Path.GetDirectoryName(targetPath);
                if (!string.IsNullOrEmpty(parent)) Directory.CreateDirectory(parent);

                using (var src = asm.GetManifestResourceStream(resName))
                {
                    if (src == null) continue;
                    try
                    {
                        using (var dst = File.Create(targetPath))
                        {
                            src.CopyTo(dst);
                        }
                    }
                    catch (IOException) { }
                }
            }
        }
    }

    internal sealed class EdgePlayerForm : Form
    {
        private const string RunKeyPath = @"Software\Microsoft\Windows\CurrentVersion\Run";
        private const string RunValueName = "NavidromeEdge";

        private readonly WebView2 _webView;
        private readonly NotifyIcon _trayIcon;
        private readonly string _settingsPath;
        private readonly string _userDataDir;
        private readonly string _widgetDir;
        private string _preferredDevice;
        private bool _alwaysOnTop;
        private bool _borderlessFullscreen = true;

        public EdgePlayerForm(string appData, string widgetDir)
        {
            _settingsPath = Path.Combine(appData, "desktop.ini");
            _userDataDir = Path.Combine(appData, "WebView2");
            _widgetDir = widgetDir;

            LoadPreferences();

            var appIcon = Icon.ExtractAssociatedIcon(Application.ExecutablePath) ?? SystemIcons.Application;

            Text = "Navidrome Edge";
            Icon = appIcon;
            BackColor = Color.FromArgb(8, 10, 16);
            StartPosition = FormStartPosition.Manual;
            ShowInTaskbar = true;
            KeyPreview = true;
            TopMost = _alwaysOnTop;

            _webView = new WebView2
            {
                Dock = DockStyle.Fill,
                DefaultBackgroundColor = Color.FromArgb(8, 10, 16)
            };
            Controls.Add(_webView);

            _trayIcon = new NotifyIcon
            {
                Text = "Navidrome Edge (XENEON EDGE)",
                Icon = appIcon,
                Visible = true,
                ContextMenuStrip = BuildTrayMenu()
            };
            _trayIcon.DoubleClick += (_, __) => ToggleShowMinimize();

            ApplyWindowMode();

            KeyDown += (_, e) =>
            {
                if (e.KeyCode == Keys.F5) _webView.Reload();
                else if (e.KeyCode == Keys.F11) ToggleFullscreenMode();
                else if (e.KeyCode == Keys.Escape && e.Shift) Close();
            };

            Load += async (_, __) => await InitWebViewAsync();
            FormClosing += (_, __) =>
            {
                _trayIcon.Visible = false;
                _trayIcon.Dispose();
            };
        }

        private async Task InitWebViewAsync()
        {
            try
            {
                if (!Directory.Exists(_widgetDir) || !File.Exists(Path.Combine(_widgetDir, "index.html")))
                {
                    MessageBox.Show(
                        "Widget files could not be extracted to:\n" + _widgetDir,
                        "Navidrome Edge",
                        MessageBoxButtons.OK,
                        MessageBoxIcon.Error
                    );
                    Close();
                    return;
                }

                var options = new CoreWebView2EnvironmentOptions("--autoplay-policy=no-user-gesture-required");
                var env = await CoreWebView2Environment.CreateAsync(null, _userDataDir, options);
                await _webView.EnsureCoreWebView2Async(env);

                _webView.CoreWebView2.Settings.AreDefaultContextMenusEnabled = false;
                _webView.CoreWebView2.Settings.IsStatusBarEnabled = false;
                _webView.CoreWebView2.Settings.IsZoomControlEnabled = false;

                _webView.CoreWebView2.SetVirtualHostNameToFolderMapping(
                    "navidrome.edge",
                    _widgetDir,
                    CoreWebView2HostResourceAccessKind.Allow
                );

                _webView.CoreWebView2.WebMessageReceived += (_, e) =>
                {
                    var cmd = e.TryGetWebMessageAsString();
                    if (cmd == "minimize") WindowState = FormWindowState.Minimized;
                    else if (cmd == "toggle-fullscreen") ToggleFullscreenMode();
                    else if (cmd == "close") Close();
                    else if (cmd != null && cmd.StartsWith("open-url:", StringComparison.Ordinal))
                    {
                        var url = cmd.Substring(9).Trim();
                        if (url.StartsWith("https://", StringComparison.OrdinalIgnoreCase) || url.StartsWith("http://", StringComparison.OrdinalIgnoreCase))
                        {
                            try { Process.Start(new ProcessStartInfo(url) { UseShellExecute = true }); } catch { }
                        }
                    }
                    else if (cmd != null && cmd.StartsWith("metallum:", StringComparison.Ordinal))
                    {
                        var artist = cmd.Substring(9).Trim();
                        _ = FetchAndSendMetallumAsync(artist);
                    }
                    else if (cmd != null && cmd.StartsWith("install-update:", StringComparison.Ordinal))
                    {
                        var tag = cmd.Substring(15).Trim();
                        _ = DownloadAndInstallUpdateAsync(tag);
                    }
                };

                _webView.CoreWebView2.Navigate("http://navidrome.edge/index.html");
                _ = Task.Delay(5000).ContinueWith(_ => CheckForUpdatesAsync(false));
            }
            catch (Exception ex)
            {
                MessageBox.Show(
                    "WebView2 initialization failed. Make sure Microsoft Edge WebView2 Runtime is installed.\n\n" + ex.Message,
                    "Navidrome Edge",
                    MessageBoxButtons.OK,
                    MessageBoxIcon.Error
                );
                Close();
            }
        }

        private static Version GetCurrentAppVersion()
        {
            var v = Assembly.GetExecutingAssembly().GetName().Version;
            return v != null ? new Version(v.Major, v.Minor, Math.Max(0, v.Build)) : new Version(2, 13, 0);
        }

        private async Task CheckForUpdatesAsync(bool manual)
        {
            try
            {
                using (var handler = new HttpClientHandler { AllowAutoRedirect = true })
                using (var client = new HttpClient(handler) { Timeout = TimeSpan.FromSeconds(10) })
                {
                    client.DefaultRequestHeaders.TryAddWithoutValidation("User-Agent", "NavidromeEdgeUpdater");
                    using (var resp = await client.GetAsync("https://github.com/brunopatuleia/navidrome-xeneon-edge/releases/latest", HttpCompletionOption.ResponseHeadersRead))
                    {
                        var finalUrl = resp.RequestMessage != null && resp.RequestMessage.RequestUri != null
                            ? resp.RequestMessage.RequestUri.ToString()
                            : "";
                        var m = Regex.Match(finalUrl, @"/releases/tag/(v?\d+\.\d+\.\d+)");
                        if (!m.Success)
                        {
                            if (manual) MessageBox.Show("Could not determine the latest version.", "Navidrome Edge");
                            return;
                        }
                        var latestTag = m.Groups[1].Value;
                        var latestVer = new Version(latestTag.TrimStart('v', 'V'));
                        var curVer = GetCurrentAppVersion();

                        if (latestVer > curVer)
                        {
                            if (manual)
                            {
                                var res = MessageBox.Show(
                                    "Navidrome Edge " + latestTag + " is available (you have v" + curVer + ").\n\nDownload and install the update now?",
                                    "Update Available",
                                    MessageBoxButtons.YesNo,
                                    MessageBoxIcon.Information
                                );
                                if (res == DialogResult.Yes)
                                {
                                    await DownloadAndInstallUpdateAsync(latestTag);
                                    return;
                                }
                            }
                            if (!IsDisposed && _webView != null && _webView.CoreWebView2 != null)
                            {
                                BeginInvoke((Action)(() =>
                                {
                                    try
                                    {
                                        var js = "if(window.__ndEdgeOnUpdateAvailable){window.__ndEdgeOnUpdateAvailable({tag:" + JsonEsc(latestTag) + "});}";
                                        _webView.CoreWebView2.ExecuteScriptAsync(js);
                                    }
                                    catch { }
                                }));
                            }
                        }
                        else if (manual)
                        {
                            MessageBox.Show("You are already on the latest version (v" + curVer + ").", "Navidrome Edge", MessageBoxButtons.OK, MessageBoxIcon.Information);
                        }
                    }
                }
            }
            catch (Exception ex)
            {
                if (manual) MessageBox.Show("Update check failed: " + ex.Message, "Navidrome Edge", MessageBoxButtons.OK, MessageBoxIcon.Warning);
            }
        }

        private async Task DownloadAndInstallUpdateAsync(string tag)
        {
            if (string.IsNullOrWhiteSpace(tag)) return;
            var setupUrl = "https://github.com/brunopatuleia/navidrome-xeneon-edge/releases/download/" + Uri.EscapeDataString(tag) + "/NavidromeEdge-Setup_" + Uri.EscapeDataString(tag) + ".exe";
            var setupPath = Path.Combine(Path.GetTempPath(), "NavidromeEdge-Setup_" + tag + ".exe");
            try
            {
                using (var client = new HttpClient { Timeout = TimeSpan.FromMinutes(2) })
                {
                    client.DefaultRequestHeaders.TryAddWithoutValidation("User-Agent", "NavidromeEdgeUpdater");
                    var bytes = await client.GetByteArrayAsync(setupUrl);
                    File.WriteAllBytes(setupPath, bytes);
                }
                Process.Start(new ProcessStartInfo(setupPath, "/SILENT /NORESTART") { UseShellExecute = true });
            }
            catch
            {
                try { Process.Start(new ProcessStartInfo("https://github.com/brunopatuleia/navidrome-xeneon-edge/releases/tag/" + tag) { UseShellExecute = true }); } catch { }
            }
        }

        private static readonly HttpClient _http = CreateHttpClient();

        private static HttpClient CreateHttpClient()
        {
            ServicePointManager.SecurityProtocol = SecurityProtocolType.Tls12;
            var client = new HttpClient { Timeout = TimeSpan.FromSeconds(12) };
            client.DefaultRequestHeaders.TryAddWithoutValidation("User-Agent", "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36");
            client.DefaultRequestHeaders.TryAddWithoutValidation("Accept", "application/json, text/html, */*");
            return client;
        }

        private static string JsonEsc(string s)
        {
            if (string.IsNullOrEmpty(s)) return "\"\"";
            var sb = new StringBuilder(s.Length + 8);
            sb.Append('"');
            foreach (var c in s)
            {
                if (c == '\\') sb.Append("\\\\");
                else if (c == '"') sb.Append("\\\"");
                else if (c == '\n') sb.Append("\\n");
                else if (c == '\r') sb.Append("");
                else if (c == '\t') sb.Append("\\t");
                else if (c < 32) sb.Append(' ');
                else sb.Append(c);
            }
            sb.Append('"');
            return sb.ToString();
        }

        private static string StripHtml(string html)
        {
            if (string.IsNullOrEmpty(html)) return "";
            var noTags = Regex.Replace(html, "<[^>]+>", " ");
            return Regex.Replace(WebUtility.HtmlDecode(noTags), @"\s+", " ").Trim();
        }

        private static string ExtractBandStat(string html, string label)
        {
            var m = Regex.Match(html, @"<dt>" + Regex.Escape(label) + @":</dt>\s*<dd[^>]*>(.*?)</dd>", RegexOptions.Singleline | RegexOptions.IgnoreCase);
            return m.Success ? StripHtml(m.Groups[1].Value) : "";
        }

        private async Task FetchAndSendMetallumAsync(string artist)
        {
            string payloadJson = "{\"artist\":" + JsonEsc(artist) + ",\"found\":false}";
            try
            {
                if (!string.IsNullOrWhiteSpace(artist))
                {
                    var searchUrl = "https://www.metal-archives.com/search/ajax-band-search/?field=name&query=" + Uri.EscapeDataString(artist);
                    var json = await _http.GetStringAsync(searchUrl);

                    // Match rows: ["<a href=\"https://www.metal-archives.com/bands/...\">Band Name</a>...", "Genre", "Country"]
                    var rowMatches = Regex.Matches(json, @"\[\s*""<a href=\\""(https://www\.metal-archives\.com/bands/[^\\""]+)\\"">([^<]+)</a>[^""]*""\s*,\s*""([^""]*)""\s*,\s*""([^""]*)""\s*\]");
                    string bandUrl = null, bandName = null, genre = null, country = null;

                    foreach (Match rm in rowMatches)
                    {
                        var u = rm.Groups[1].Value.Replace("\\/", "/");
                        var n = WebUtility.HtmlDecode(rm.Groups[2].Value).Trim();
                        var g = WebUtility.HtmlDecode(rm.Groups[3].Value).Trim();
                        var c = WebUtility.HtmlDecode(rm.Groups[4].Value).Trim();
                        if (string.Equals(n, artist, StringComparison.OrdinalIgnoreCase))
                        {
                            bandUrl = u; bandName = n; genre = g; country = c;
                            break;
                        }
                        if (bandUrl == null)
                        {
                            bandUrl = u; bandName = n; genre = g; country = c;
                        }
                    }

                    if (!string.IsNullOrEmpty(bandUrl))
                    {
                        string logo = "", photo = "", location = "", status = "", formed = "", themes = "", label = "", years = "";
                        try
                        {
                            var pageHtml = await _http.GetStringAsync(bandUrl);
                            var mLogo = Regex.Match(pageHtml, @"id=""logo""[^>]*href=""([^""]+)""", RegexOptions.IgnoreCase);
                            if (mLogo.Success) logo = mLogo.Groups[1].Value;
                            var mPhoto = Regex.Match(pageHtml, @"id=""photo""[^>]*href=""([^""]+)""", RegexOptions.IgnoreCase);
                            if (mPhoto.Success) photo = mPhoto.Groups[1].Value;

                            var pCountry = ExtractBandStat(pageHtml, "Country of origin");
                            if (!string.IsNullOrEmpty(pCountry)) country = pCountry;
                            location = ExtractBandStat(pageHtml, "Location");
                            status = ExtractBandStat(pageHtml, "Status");
                            formed = ExtractBandStat(pageHtml, "Formed in");
                            var pGenre = ExtractBandStat(pageHtml, "Genre");
                            if (!string.IsNullOrEmpty(pGenre)) genre = pGenre;
                            themes = ExtractBandStat(pageHtml, "Themes");
                            label = ExtractBandStat(pageHtml, "Current label");
                            if (string.IsNullOrEmpty(label)) label = ExtractBandStat(pageHtml, "Last label");
                            years = ExtractBandStat(pageHtml, "Years active");
                        }
                        catch { }

                        payloadJson = "{" +
                            "\"artist\":" + JsonEsc(artist) + "," +
                            "\"found\":true," +
                            "\"name\":" + JsonEsc(bandName) + "," +
                            "\"url\":" + JsonEsc(bandUrl) + "," +
                            "\"logo\":" + JsonEsc(logo) + "," +
                            "\"photo\":" + JsonEsc(photo) + "," +
                            "\"country\":" + JsonEsc(country) + "," +
                            "\"location\":" + JsonEsc(location) + "," +
                            "\"status\":" + JsonEsc(status) + "," +
                            "\"formed\":" + JsonEsc(formed) + "," +
                            "\"genre\":" + JsonEsc(genre) + "," +
                            "\"themes\":" + JsonEsc(themes) + "," +
                            "\"label\":" + JsonEsc(label) + "," +
                            "\"years\":" + JsonEsc(years) +
                            "}";
                    }
                }
            }
            catch { }

            try
            {
                if (!IsDisposed && _webView != null && _webView.CoreWebView2 != null)
                {
                    BeginInvoke((Action)(() =>
                    {
                        try
                        {
                            _webView.CoreWebView2.ExecuteScriptAsync("if(window.__ndEdgeOnMetallum){window.__ndEdgeOnMetallum(" + payloadJson + ");}");
                        }
                        catch { }
                    }));
                }
            }
            catch { }
        }

        private Screen PickTargetScreen()
        {
            var screens = Screen.AllScreens;
            if (!string.IsNullOrEmpty(_preferredDevice))
            {
                var saved = screens.FirstOrDefault(s => string.Equals(s.DeviceName, _preferredDevice, StringComparison.OrdinalIgnoreCase));
                if (saved != null) return saved;
            }

            var edge = screens.FirstOrDefault(s =>
                (s.Bounds.Width == 2560 && s.Bounds.Height == 720) ||
                (s.Bounds.Width == 720 && s.Bounds.Height == 2560)
            );
            if (edge != null) return edge;

            var ultrawide = screens.FirstOrDefault(s =>
                !s.Primary && s.Bounds.Height > 0 && ((double)s.Bounds.Width / s.Bounds.Height) >= 2.8
            );
            if (ultrawide != null) return ultrawide;

            return screens.FirstOrDefault(s => !s.Primary) ?? Screen.PrimaryScreen;
        }

        private void ApplyWindowMode()
        {
            var target = PickTargetScreen();
            if (_borderlessFullscreen)
            {
                WindowState = FormWindowState.Normal;
                FormBorderStyle = FormBorderStyle.None;
                Bounds = target.Bounds;
            }
            else
            {
                FormBorderStyle = FormBorderStyle.Sizable;
                var w = Math.Min(target.WorkingArea.Width - 40, Math.Max(1100, target.WorkingArea.Width - 120));
                var h = Math.Min(target.WorkingArea.Height - 40, Math.Max(560, target.WorkingArea.Height - 60));
                Bounds = new Rectangle(
                    target.WorkingArea.X + (target.WorkingArea.Width - w) / 2,
                    target.WorkingArea.Y + (target.WorkingArea.Height - h) / 2,
                    w,
                    h
                );
            }
        }

        private void ToggleFullscreenMode()
        {
            _borderlessFullscreen = !_borderlessFullscreen;
            SavePreferences();
            ApplyWindowMode();
        }

        private void ToggleShowMinimize()
        {
            if (WindowState == FormWindowState.Minimized)
            {
                WindowState = FormWindowState.Normal;
                ApplyWindowMode();
                Activate();
                BringToFront();
            }
            else
            {
                WindowState = FormWindowState.Minimized;
            }
        }

        private static bool IsStartWithWindowsEnabled()
        {
            try
            {
                using (var key = Registry.CurrentUser.OpenSubKey(RunKeyPath, false))
                {
                    return key != null && key.GetValue(RunValueName) != null;
                }
            }
            catch { return false; }
        }

        private static void SetStartWithWindows(bool enable)
        {
            try
            {
                using (var key = Registry.CurrentUser.OpenSubKey(RunKeyPath, true))
                {
                    if (key == null) return;
                    if (enable) key.SetValue(RunValueName, "\"" + Application.ExecutablePath + "\"");
                    else key.DeleteValue(RunValueName, false);
                }
            }
            catch { }
        }

        private ContextMenuStrip BuildTrayMenu()
        {
            var menu = new ContextMenuStrip();
            menu.Opening += (_, __) => RebuildMenuItems(menu);
            RebuildMenuItems(menu);
            return menu;
        }

        private void RebuildMenuItems(ContextMenuStrip menu)
        {
            menu.Items.Clear();

            var showItem = new ToolStripMenuItem(WindowState == FormWindowState.Minimized ? "Restore Window" : "Minimize Window");
            showItem.Click += (_, __) => ToggleShowMinimize();
            menu.Items.Add(showItem);

            var fsItem = new ToolStripMenuItem("Borderless Fullscreen (F11)") { Checked = _borderlessFullscreen };
            fsItem.Click += (_, __) => ToggleFullscreenMode();
            menu.Items.Add(fsItem);

            var displayMenu = new ToolStripMenuItem("Display");
            var current = PickTargetScreen();
            int idx = 1;
            foreach (var s in Screen.AllScreens)
            {
                var scr = s;
                var label = $"Display {idx}: {scr.Bounds.Width}x{scr.Bounds.Height}" +
                            (scr.Bounds.Width == 2560 && scr.Bounds.Height == 720 ? " (XENEON EDGE)" : "") +
                            (scr.Primary ? " [Primary]" : "");
                var item = new ToolStripMenuItem(label)
                {
                    Checked = string.Equals(scr.DeviceName, current.DeviceName, StringComparison.OrdinalIgnoreCase)
                };
                item.Click += (_, __) =>
                {
                    _preferredDevice = scr.DeviceName;
                    SavePreferences();
                    ApplyWindowMode();
                };
                displayMenu.DropDownItems.Add(item);
                idx++;
            }
            menu.Items.Add(displayMenu);

            var topItem = new ToolStripMenuItem("Always on Top") { Checked = _alwaysOnTop };
            topItem.Click += (_, __) =>
            {
                _alwaysOnTop = !_alwaysOnTop;
                TopMost = _alwaysOnTop;
                SavePreferences();
            };
            menu.Items.Add(topItem);

            var startupItem = new ToolStripMenuItem("Start with Windows") { Checked = IsStartWithWindowsEnabled() };
            startupItem.Click += (_, __) => SetStartWithWindows(!IsStartWithWindowsEnabled());
            menu.Items.Add(startupItem);

            var reloadItem = new ToolStripMenuItem("Reload (F5)");
            reloadItem.Click += (_, __) => _webView.Reload();
            menu.Items.Add(reloadItem);

            var updateItem = new ToolStripMenuItem("Check for Updates...");
            updateItem.Click += (_, __) => { _ = CheckForUpdatesAsync(true); };
            menu.Items.Add(updateItem);

            menu.Items.Add(new ToolStripSeparator());

            var exitItem = new ToolStripMenuItem("Exit");
            exitItem.Click += (_, __) => Close();
            menu.Items.Add(exitItem);
        }

        private void LoadPreferences()
        {
            try
            {
                if (!File.Exists(_settingsPath)) return;
                foreach (var line in File.ReadAllLines(_settingsPath))
                {
                    var parts = line.Split(new[] { '=' }, 2);
                    if (parts.Length != 2) continue;
                    if (parts[0] == "device") _preferredDevice = parts[1].Trim();
                    else if (parts[0] == "topmost") _alwaysOnTop = parts[1].Trim() == "1";
                    else if (parts[0] == "fullscreen") _borderlessFullscreen = parts[1].Trim() != "0";
                }
            }
            catch { }
        }

        private void SavePreferences()
        {
            try
            {
                File.WriteAllLines(_settingsPath, new[]
                {
                    "device=" + (_preferredDevice ?? ""),
                    "topmost=" + (_alwaysOnTop ? "1" : "0"),
                    "fullscreen=" + (_borderlessFullscreen ? "1" : "0")
                });
            }
            catch { }
        }
    }
}
