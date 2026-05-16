using System.Text.Json;
using System.Text.Json.Nodes;

namespace PleadingPaper.Desktop.Services;

internal sealed class DocumentStore
{
    private readonly string _root;
    private readonly string _documentsRoot;
    private readonly string _historyRoot;
    private static readonly JsonSerializerOptions JsonOptions = new(JsonSerializerDefaults.Web)
    {
        WriteIndented = true
    };

    public DocumentStore()
    {
        _root = Path.Combine(
            Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
            "PleadingPaper");
        _documentsRoot = Path.Combine(_root, "documents");
        _historyRoot = Path.Combine(_root, "history");
        Directory.CreateDirectory(_documentsRoot);
        Directory.CreateDirectory(_historyRoot);
    }

    public string HandleGet(Uri uri)
    {
        Dictionary<string, string> query = ParseQuery(uri.Query);
        if (query.ContainsKey("list"))
        {
            if (query.ContainsKey("deleted"))
            {
                return JsonSerializer.Serialize(new { documents = Array.Empty<object>() }, JsonOptions);
            }

            var documents = Directory.GetFiles(_documentsRoot, "*.json")
                .Select(path =>
                {
                    JsonNode? data = ReadJson(path)?["data"];
                    return new
                    {
                        id = Path.GetFileNameWithoutExtension(path),
                        title = data?["documentTitle"]?.GetValue<string>() ?? Path.GetFileNameWithoutExtension(path),
                        tags = data?["tags"]?.AsArray().Select(tag => tag?.GetValue<string>()).Where(tag => !string.IsNullOrWhiteSpace(tag)).ToArray() ?? Array.Empty<string>(),
                        updatedAt = File.GetLastWriteTimeUtc(path).ToString("O")
                    };
                })
                .OrderByDescending(document => document.updatedAt)
                .ToArray();

            return JsonSerializer.Serialize(new { documents }, JsonOptions);
        }

        string id = SafeId(query.GetValueOrDefault("id") ?? "default");
        if (query.ContainsKey("history"))
        {
            string historyFile = Path.Combine(_historyRoot, id + ".json");
            JsonArray versions = ReadJson(historyFile)?["versions"]?.AsArray() ?? new JsonArray();
            return JsonSerializer.Serialize(new { versions }, JsonOptions);
        }

        JsonNode? document = ReadJson(DocumentPath(id));
        return JsonSerializer.Serialize(new { data = document?["data"] }, JsonOptions);
    }

    public string HandlePost(string body)
    {
        JsonNode? payload = JsonNode.Parse(string.IsNullOrWhiteSpace(body) ? "{}" : body);
        string id = SafeId(payload?["id"]?.GetValue<string>() ?? "default");
        JsonNode? data = payload?["data"]?.DeepClone();
        if (data is null)
        {
            return JsonSerializer.Serialize(new { ok = false, error = "Missing data" }, JsonOptions);
        }

        JsonObject document = new()
        {
            ["id"] = id,
            ["data"] = data.DeepClone(),
            ["updatedAt"] = DateTimeOffset.UtcNow.ToString("O")
        };

        File.WriteAllText(DocumentPath(id), document.ToJsonString(JsonOptions));
        AppendHistory(id, data);
        return JsonSerializer.Serialize(new { ok = true }, JsonOptions);
    }

    private void AppendHistory(string id, JsonNode data)
    {
        string historyFile = Path.Combine(_historyRoot, id + ".json");
        JsonArray versions = ReadJson(historyFile)?["versions"]?.AsArray() ?? new JsonArray();
        versions.Add(new JsonObject
        {
            ["createdAt"] = DateTimeOffset.UtcNow.ToString("O"),
            ["data"] = data.DeepClone()
        });

        while (versions.Count > 100)
        {
            versions.RemoveAt(0);
        }

        JsonObject history = new() { ["versions"] = versions };
        File.WriteAllText(historyFile, history.ToJsonString(JsonOptions));
    }

    private string DocumentPath(string id) => Path.Combine(_documentsRoot, id + ".json");

    private static JsonNode? ReadJson(string path)
    {
        if (!File.Exists(path))
        {
            return null;
        }

        return JsonNode.Parse(File.ReadAllText(path));
    }

    private static string SafeId(string id)
    {
        string safe = new(id.Where(ch => char.IsLetterOrDigit(ch) || ch is '-' or '_').ToArray());
        return string.IsNullOrWhiteSpace(safe) ? "default" : safe;
    }

    private static Dictionary<string, string> ParseQuery(string query)
    {
        return query.TrimStart('?')
            .Split('&', StringSplitOptions.RemoveEmptyEntries)
            .Select(part => part.Split('=', 2))
            .ToDictionary(
                part => Uri.UnescapeDataString(part[0]),
                part => part.Length > 1 ? Uri.UnescapeDataString(part[1].Replace("+", " ")) : string.Empty,
                StringComparer.OrdinalIgnoreCase);
    }
}
