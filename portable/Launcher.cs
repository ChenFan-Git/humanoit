// Small Windows launcher for the portable Chinese edition. It starts the
// bundled Node.js without a console window, opens the editor in Chrome or
// Edge, and stops everything it started when the window is closed.
using System;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Reflection;
using System.Runtime.InteropServices;
using System.Text;
using System.Threading;
using System.Windows.Forms;
using Microsoft.Win32;

[assembly: AssemblyTitle("Humanoit 中文版启动器")]
[assembly: AssemblyProduct("Humanoit 中文版")]
[assembly: AssemblyDescription("启动本机的 Humanoit 编辑器和 Companion")]
[assembly: AssemblyVersion("1.1.0.2")]
[assembly: AssemblyFileVersion("1.1.0.2")]

static class Program {
  const string Id = "Local\\HumanoitZhLauncher";

  [STAThread]
  static void Main() {
    Application.EnableVisualStyles();
    Application.SetCompatibleTextRenderingDefault(false);
    bool first;
    using (var mutex = new Mutex(true, Id, out first))
    using (var signal = new EventWaitHandle(false, EventResetMode.AutoReset, Id + "Show")) {
      // A second double-click brings the running launcher back instead of failing.
      if (!first) { signal.Set(); return; }
      Application.Run(new Launcher(signal));
      GC.KeepAlive(mutex);
    }
  }
}

class Launcher : Form {
  readonly string root = AppDomain.CurrentDomain.BaseDirectory;
  readonly string log = Path.Combine(Path.GetTempPath(), "Humanoit中文版-运行日志.txt");
  readonly Label status = new Label(), detail = new Label();
  readonly Button open = new Button(), quit = new Button();
  readonly object gate = new object();
  IntPtr job;
  Process node;
  string url, failure;
  bool closing;

  public Launcher(EventWaitHandle signal) {
    AutoScaleDimensions = new SizeF(96, 96);
    AutoScaleMode = AutoScaleMode.Dpi;
    Font = new Font("Microsoft YaHei UI", 9f);
    Text = "Humanoit 中文版";
    Icon = Icon.ExtractAssociatedIcon(Application.ExecutablePath);
    ClientSize = new Size(430, 218);
    FormBorderStyle = FormBorderStyle.FixedSingle;
    MaximizeBox = false;
    StartPosition = FormStartPosition.CenterScreen;
    BackColor = Color.FromArgb(37, 34, 32);
    ForeColor = Color.FromArgb(231, 225, 217);

    status.SetBounds(24, 22, 382, 30);
    status.Font = new Font("Microsoft YaHei UI", 13f, FontStyle.Bold);
    status.Text = "正在启动…";
    detail.SetBounds(24, 60, 382, 74);
    detail.ForeColor = Color.FromArgb(170, 161, 152);
    detail.Text = "正在准备本机的编辑器和 Companion，通常只需几秒。";

    Style(open, "打开编辑器", 24, Color.FromArgb(204, 120, 92), Color.FromArgb(28, 26, 24));
    open.Enabled = false;
    open.Click += delegate { if (failure != null) Show(log); else OpenEditor(); };
    Style(quit, "停止并退出", 156, Color.FromArgb(58, 52, 47), ForeColor);
    quit.Click += delegate { Close(); };
    var help = new LinkLabel { Text = "使用说明", AutoSize = true, Location = new Point(332, 146),
      LinkColor = Color.FromArgb(223, 147, 116), ActiveLinkColor = Color.White };
    help.LinkClicked += delegate { Show(Path.Combine(root, "使用说明.html")); };
    var official = new LinkLabel { Text = "官方编辑器", AutoSize = true, Location = new Point(332, 169),
      LinkColor = help.LinkColor, ActiveLinkColor = Color.White };
    official.LinkClicked += delegate { Show("https://humanoit.dev/"); };
    Controls.AddRange(new Control[] { status, detail, open, quit, help, official });

    Shown += delegate { Start(); };
    FormClosing += OnClosing;
    var wait = new Thread(delegate() {
      while (true) {
        signal.WaitOne();
        if (closing) return;
        Ui(delegate { WindowState = FormWindowState.Normal; Activate(); if (url != null) OpenEditor(); });
      }
    });
    wait.IsBackground = true;
    wait.Start();
  }

  static void Style(Button b, string text, int x, Color back, Color fore) {
    b.Text = text;
    b.SetBounds(x, 148, 120, 36);
    b.FlatStyle = FlatStyle.Flat;
    b.FlatAppearance.BorderSize = 0;
    b.BackColor = back;
    b.ForeColor = fore;
  }

  void Ui(MethodInvoker action) {
    try { if (!closing && IsHandleCreated) BeginInvoke(action); } catch (InvalidOperationException) { }
  }

  void Start() {
    var exe = Path.Combine(root, "bin", "node.exe");
    var script = Path.Combine(root, "portable", "launch.mjs");
    if (!Environment.Is64BitOperatingSystem) { Fail("此版本需要 64 位的 Windows 10 或 Windows 11。"); return; }
    if (!File.Exists(exe) || !File.Exists(script)) {
      Fail("找不到程序文件。请先把压缩包完整解压到一个文件夹，再双击里面的启动程序。"); return;
    }
    try {
      File.WriteAllText(log, DateTime.Now.ToString("yyyy-MM-dd HH:mm:ss") + " 启动\r\n", Encoding.UTF8);
      job = KillOnClose();
      node = new Process();
      node.StartInfo = new ProcessStartInfo(exe, "\"" + script + "\" --attached") {
        WorkingDirectory = root, UseShellExecute = false, CreateNoWindow = true,
        RedirectStandardInput = true, RedirectStandardOutput = true, RedirectStandardError = true,
        StandardOutputEncoding = Encoding.UTF8, StandardErrorEncoding = Encoding.UTF8
      };
      // A developer's Node settings must not change how this copy runs.
      node.StartInfo.EnvironmentVariables.Remove("NODE_OPTIONS");
      node.StartInfo.EnvironmentVariables.Remove("NODE_PATH");
      node.EnableRaisingEvents = true;
      node.OutputDataReceived += Line;
      node.ErrorDataReceived += Line;
      node.Exited += delegate { Ui(delegate { if (failure == null) Fail("后台服务已停止。请关闭此窗口后重新启动。"); }); };
      node.Start();
      AssignProcessToJobObject(job, node.Handle);
      node.BeginOutputReadLine();
      node.BeginErrorReadLine();
    } catch (Exception e) { Fail("无法启动后台服务：" + e.Message); }
  }

  void Line(object sender, DataReceivedEventArgs e) {
    if (e.Data == null) return;
    lock (gate) { try { File.AppendAllText(log, e.Data + "\r\n", Encoding.UTF8); } catch (IOException) { } }
    if (e.Data.StartsWith("@ready ")) {
      var address = e.Data.Substring(7).Trim();
      Ui(delegate {
        url = address;
        status.Text = "正在运行";
        detail.Text = "使用编辑器时请保持此窗口打开（可以最小化）。\n" +
          "首次使用：点“新建项目”→“连接”→“允许连接”，再按提示下载角色文件（约 185 MB）。";
        open.Enabled = true;
        OpenEditor();
      });
    } else if (e.Data.StartsWith("@note ")) {
      var note = e.Data.Substring(6);
      Ui(delegate { detail.Text = note; });
    } else if (e.Data.StartsWith("@error ")) {
      var message = e.Data.Substring(7);
      Ui(delegate { Fail(message); });
    }
  }

  void Fail(string message) {
    failure = message;
    url = null;
    status.Text = "没有启动成功";
    detail.Text = message;
    open.Text = "查看日志";
    open.Enabled = File.Exists(log);
    Activate();
  }

  // A computer can have several copies registered. Use the newest one.
  static string Browser(string name) {
    string found = null;
    var newest = new Version(0, 0);
    foreach (var hive in new[] { RegistryHive.CurrentUser, RegistryHive.LocalMachine })
    foreach (var view in new[] { RegistryView.Registry64, RegistryView.Registry32 })
      using (var key = RegistryKey.OpenBaseKey(hive, view).OpenSubKey(@"SOFTWARE\Microsoft\Windows\CurrentVersion\App Paths\" + name)) {
        var path = key == null ? null : key.GetValue(null) as string;
        if (path == null || !File.Exists(path = path.Trim('"'))) continue;
        var info = FileVersionInfo.GetVersionInfo(path);
        var version = new Version(info.FileMajorPart, info.FileMinorPart, info.FileBuildPart, info.FilePrivatePart);
        if (found == null || version > newest) { found = path; newest = version; }
      }
    return found;
  }

  // Use the default browser if it is Chrome or Edge. Otherwise choose one.
  static string Browser() {
    using (var key = Registry.CurrentUser.OpenSubKey(@"SOFTWARE\Microsoft\Windows\Shell\Associations\UrlAssociations\http\UserChoice")) {
      var id = key == null ? "" : (key.GetValue("ProgId") as string ?? "");
      var edge = Browser("msedge.exe");
      if (id.StartsWith("MSEdge") && edge != null) return edge;
      return Browser("chrome.exe") ?? edge;
    }
  }

  void OpenEditor() {
    if (url == null) return;
    var browser = Browser();
    try {
      if (browser != null) Process.Start(new ProcessStartInfo(browser, url) { UseShellExecute = false });
      else {
        Process.Start(new ProcessStartInfo(url) { UseShellExecute = true });
        detail.Text = "没有找到 Chrome 或 Edge。编辑器只支持这两个浏览器的桌面版，请安装后再打开：\n" + url;
      }
    } catch (Exception e) { detail.Text = "无法打开浏览器（" + e.Message + "）。请手动在 Chrome 或 Edge 中打开：\n" + url; }
  }

  void Show(string file) {
    try { Process.Start(new ProcessStartInfo(file) { UseShellExecute = true }); }
    catch (Exception e) { MessageBox.Show(this, "无法打开 " + file + "\n" + e.Message, Text); }
  }

  void OnClosing(object sender, FormClosingEventArgs e) {
    if (e.CloseReason == CloseReason.UserClosing && url != null &&
        MessageBox.Show(this, "停止后编辑器将无法继续使用。请先在编辑器里保存项目。\n\n现在停止并退出吗？", Text,
          MessageBoxButtons.YesNo, MessageBoxIcon.Question, MessageBoxDefaultButton.Button2) != DialogResult.Yes) {
      e.Cancel = true;
      return;
    }
    closing = true;
    // The server stops when this pipe closes. The job ends anything left over.
    try { if (node != null && !node.HasExited) { node.StandardInput.Close(); node.WaitForExit(2000); } } catch (Exception) { }
    if (job != IntPtr.Zero) CloseHandle(job);
  }

  // Windows ends every process in this job when the launcher goes away.
  static IntPtr KillOnClose() {
    var handle = CreateJobObject(IntPtr.Zero, null);
    var info = new ExtendedLimits();
    info.Basic.LimitFlags = 0x2000;
    var size = Marshal.SizeOf(typeof(ExtendedLimits));
    var memory = Marshal.AllocHGlobal(size);
    try {
      Marshal.StructureToPtr(info, memory, false);
      SetInformationJobObject(handle, 9, memory, (uint)size);
    } finally { Marshal.FreeHGlobal(memory); }
    return handle;
  }

  [StructLayout(LayoutKind.Sequential)]
  struct BasicLimits {
    public long PerProcessUserTimeLimit, PerJobUserTimeLimit;
    public uint LimitFlags;
    public UIntPtr MinimumWorkingSetSize, MaximumWorkingSetSize;
    public uint ActiveProcessLimit;
    public UIntPtr Affinity;
    public uint PriorityClass, SchedulingClass;
  }
  [StructLayout(LayoutKind.Sequential)]
  struct ExtendedLimits {
    public BasicLimits Basic;
    public ulong ReadOps, WriteOps, OtherOps, ReadBytes, WriteBytes, OtherBytes;
    public UIntPtr ProcessMemoryLimit, JobMemoryLimit, PeakProcessMemoryUsed, PeakJobMemoryUsed;
  }
  [DllImport("kernel32.dll", CharSet = CharSet.Unicode)] static extern IntPtr CreateJobObject(IntPtr attributes, string name);
  [DllImport("kernel32.dll")] static extern bool SetInformationJobObject(IntPtr job, int kind, IntPtr info, uint size);
  [DllImport("kernel32.dll")] static extern bool AssignProcessToJobObject(IntPtr job, IntPtr process);
  [DllImport("kernel32.dll")] static extern bool CloseHandle(IntPtr handle);
}
