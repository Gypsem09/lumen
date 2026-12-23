using System;
using System.Diagnostics;
using System.IO;
using System.IO.Compression;
using System.Reflection;
using System.Security.Cryptography;
using System.Text;
using System.Web.Script.Serialization;
using System.Windows.Forms;
using Microsoft.Win32;
using System.Collections.Generic;

internal static class LumenSetup
{
    private const string Host = "com.lumen.release_cli";
    private static readonly JavaScriptSerializer Json = new JavaScriptSerializer();

    [STAThread]
    private static int Main(string[] args)
    {
        try
        {
            if (args.Length == 2 && args[0] == "--test-extract")
            {
                var testPath = Path.GetFullPath(args[1]);
                if (Directory.Exists(testPath)) throw new IOException("Test directory must not exist.");
                Prepare(testPath);
                return 0;
            }
            if (args.Length != 0) return 2;
            Application.EnableVisualStyles();
            if (MessageBox.Show(
                "Install Lumen for your Windows account? Setup copies the extension and registers its helper for Brave. " +
                "It also registers the same helper in Chrome's native messaging registry as a fallback for Brave. " +
                "Only Lumen's extension ID is authorized to use this helper.",
                "Lumen Setup", MessageBoxButtons.OKCancel, MessageBoxIcon.Question) != DialogResult.OK) return 0;

            var local = Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData);
            var root = Path.Combine(local, "Lumen");
            var manifest = Prepare(root);
            Register(@"Software\BraveSoftware\Brave-Browser\NativeMessagingHosts", manifest);
            Register(@"Software\Google\Chrome\NativeMessagingHosts", manifest);
            var extension = Path.Combine(root, "Lumen");
            bool copied = false;
            try { Clipboard.SetText(extension); copied = true; } catch (System.Runtime.InteropServices.ExternalException) {}
            bool opened = OpenBrave(local);
            bool hasCli = File.Exists(Path.Combine(local, "agy", "bin", "agy.exe"));
            MessageBox.Show(
                (opened ? "In the Brave extensions page that just opened" : "In Brave, open brave://extensions. Then") +
                ", turn on Developer mode, choose Load unpacked, and select this folder:\n\n" + extension +
                (copied ? "\n\nThe folder path is copied for you. Paste it into the folder chooser." : "") +
                "\n\nIf this copy of Lumen is already loaded, click Reload instead." +
                (hasCli ? "\n\nOpen Lumen and sign in to Google if prompted." :
                "\n\nInstall the official Google Antigravity CLI from antigravity.google before using AI chat."),
                "Lumen is ready to load", MessageBoxButtons.OK, MessageBoxIcon.Information);
            return 0;
        }
        catch (Exception error)
        {
            if (args.Length == 0) MessageBox.Show(error.Message, "Lumen Setup", MessageBoxButtons.OK, MessageBoxIcon.Error);
            return 1;
        }
    }

    private static Stream Payload(string name)
    {
        var stream = Assembly.GetExecutingAssembly().GetManifestResourceStream(name);
        if (stream == null) throw new IOException("Installer resource missing: " + name);
        return stream;
    }

    private static string Prepare(string root)
    {
        Directory.CreateDirectory(root);
        var prefix = Path.GetFullPath(root) + Path.DirectorySeparatorChar;
        using (var payload = Payload("LumenExtension.zip"))
        using (var archive = new ZipArchive(payload, ZipArchiveMode.Read))
        {
            foreach (var entry in archive.Entries)
            {
                var path = Path.GetFullPath(Path.Combine(root, entry.FullName));
                if (!path.StartsWith(prefix, StringComparison.OrdinalIgnoreCase))
                    throw new IOException("Invalid path in installer payload.");
                if (entry.Name.Length == 0) Directory.CreateDirectory(path);
                else
                {
                    Directory.CreateDirectory(Path.GetDirectoryName(path));
                    entry.ExtractToFile(path, true);
                }
            }
        }
        var extension = Json.Deserialize<Dictionary<string, object>>(File.ReadAllText(Path.Combine(root, "Lumen", "manifest.json")));
        var id = new StringBuilder(32);
        using (var sha = SHA256.Create())
        {
            var hash = sha.ComputeHash(Convert.FromBase64String((string)extension["key"]));
            for (int i = 0; i < 16; i++) id.Append((char)('a' + (hash[i] >> 4))).Append((char)('a' + (hash[i] & 15)));
        }
        var bridge = Path.Combine(root, "Bridge");
        Directory.CreateDirectory(bridge);
        foreach (var name in new[] { "LumenHost.exe", "limits.json" })
        {
            using (var source = Payload(name))
            using (var destination = File.Create(Path.Combine(bridge, name))) source.CopyTo(destination);
        }
        var manifest = Path.Combine(bridge, Host + ".json");
        File.WriteAllText(manifest, Json.Serialize(new {
            name = Host, description = "Lumen Antigravity native helper",
            path = Path.Combine(bridge, "LumenHost.exe"), type = "stdio",
            allowed_origins = new[] { "chrome-extension://" + id + "/" }
        }), new UTF8Encoding(false));
        return manifest;
    }

    private static void Register(string root, string manifest)
    {
        using (var key = Registry.CurrentUser.CreateSubKey(root + "\\" + Host))
        {
            if (key == null) throw new IOException("Could not register the Lumen helper.");
            key.SetValue("", manifest, RegistryValueKind.String);
        }
    }

    private static bool OpenBrave(string local)
    {
        const string relative = @"BraveSoftware\Brave-Browser\Application\brave.exe";
        foreach (var root in new[] { Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles),
            Environment.GetFolderPath(Environment.SpecialFolder.ProgramFilesX86), local })
        {
            var exe = Path.Combine(root, relative);
            if (!File.Exists(exe)) continue;
            try { Process.Start(exe, "brave://extensions"); return true; }
            catch (System.ComponentModel.Win32Exception) { return false; }
        }
        return false;
    }
}
