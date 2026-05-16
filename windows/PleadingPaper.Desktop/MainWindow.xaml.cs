using System.Text;
using System.Text.Json;
using Microsoft.UI.Xaml;
using Microsoft.Web.WebView2.Core;
using PleadingPaper.Desktop.Services;
using Windows.Storage.Pickers;
using WinRT.Interop;

namespace PleadingPaper.Desktop;

public sealed partial class MainWindow : Window
{
    private const string AppHost = "pleadingpaper.local";
    private readonly DocumentStore _documentStore = new();
    private bool _printToPdfInProgress;

    public MainWindow()
    {
        InitializeComponent();
        Title = "Pleading Paper";
        _ = InitializeWebViewAsync();
    }

    private async Task InitializeWebViewAsync()
    {
        await EditorWebView.EnsureCoreWebView2Async();

        string webRoot = Path.Combine(AppContext.BaseDirectory, "WebApp");
        EditorWebView.CoreWebView2.SetVirtualHostNameToFolderMapping(
            AppHost,
            webRoot,
            CoreWebView2HostResourceAccessKind.Allow);

        EditorWebView.CoreWebView2.AddWebResourceRequestedFilter(
            $"https://{AppHost}/api/document.php*",
            CoreWebView2WebResourceContext.All);
        EditorWebView.CoreWebView2.WebResourceRequested += HandleApiRequest;
        EditorWebView.CoreWebView2.WebMessageReceived += HandleWebMessageReceived;
        EditorWebView.Source = new Uri($"https://{AppHost}/index.html");
    }

    private void HandleApiRequest(CoreWebView2 sender, CoreWebView2WebResourceRequestedEventArgs args)
    {
        try
        {
            Uri uri = new(args.Request.Uri);
            string json = string.Equals(args.Request.Method, "POST", StringComparison.OrdinalIgnoreCase)
                ? _documentStore.HandlePost(ReadRequestBody(args.Request.Content))
                : _documentStore.HandleGet(uri);

            args.Response = CreateJsonResponse(sender, 200, json);
        }
        catch (Exception ex)
        {
            string json = JsonSerializer.Serialize(new { ok = false, error = ex.Message });
            args.Response = CreateJsonResponse(sender, 500, json);
        }
    }

    private async void HandleWebMessageReceived(CoreWebView2 sender, CoreWebView2WebMessageReceivedEventArgs args)
    {
        using JsonDocument message = JsonDocument.Parse(args.WebMessageAsJson);
        if (!message.RootElement.TryGetProperty("type", out JsonElement type) || type.GetString() != "printPdf")
        {
            return;
        }

        string title = message.RootElement.TryGetProperty("title", out JsonElement titleElement)
            ? titleElement.GetString() ?? "pleading-paper"
            : "pleading-paper";

        await PrintToPdfAsync(title);
    }

    private async Task PrintToPdfAsync(string title)
    {
        if (_printToPdfInProgress)
        {
            return;
        }

        FileSavePicker picker = new()
        {
            SuggestedStartLocation = PickerLocationId.DocumentsLibrary,
            SuggestedFileName = SanitizeFileName(title) + ".pdf"
        };
        picker.FileTypeChoices.Add("PDF document", new List<string> { ".pdf" });
        InitializeWithWindow.Initialize(picker, WindowNative.GetWindowHandle(this));

        Windows.Storage.StorageFile file = await picker.PickSaveFileAsync();
        if (file is null)
        {
            return;
        }

        CoreWebView2PrintSettings settings = EditorWebView.CoreWebView2.Environment.CreatePrintSettings();
        settings.ShouldPrintBackgrounds = true;
        settings.ShouldPrintHeaderAndFooter = false;
        settings.MarginTop = 0;
        settings.MarginBottom = 0;
        settings.MarginLeft = 0;
        settings.MarginRight = 0;
        settings.PageWidth = 8.5;
        settings.PageHeight = 11;
        settings.ScaleFactor = 1.0;

        _printToPdfInProgress = true;
        try
        {
            await EditorWebView.CoreWebView2.PrintToPdfAsync(file.Path, settings);
        }
        finally
        {
            _printToPdfInProgress = false;
        }
    }

    private CoreWebView2WebResourceResponse CreateJsonResponse(CoreWebView2 sender, int statusCode, string json)
    {
        byte[] bytes = Encoding.UTF8.GetBytes(json);
        MemoryStream stream = new(bytes);
        return sender.Environment.CreateWebResourceResponse(
            stream,
            statusCode,
            statusCode == 200 ? "OK" : "Error",
            "Content-Type: application/json; charset=utf-8");
    }

    private static string ReadRequestBody(Stream? stream)
    {
        if (stream is null)
        {
            return string.Empty;
        }

        using StreamReader reader = new(stream, Encoding.UTF8, leaveOpen: true);
        return reader.ReadToEnd();
    }

    private static string SanitizeFileName(string value)
    {
        string safe = new(value.Select(ch => Path.GetInvalidFileNameChars().Contains(ch) ? '-' : ch).ToArray());
        return string.IsNullOrWhiteSpace(safe) ? "pleading-paper" : safe.Trim();
    }
}
