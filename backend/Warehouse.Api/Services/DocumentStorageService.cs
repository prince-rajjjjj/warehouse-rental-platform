namespace Warehouse.Api.Services;

public class DocumentSaveResult
{
    public string? Url { get; init; }
    public string? OriginalFileName { get; init; }
    public string? Error { get; init; }
    public bool Success => Error is null;
}

public class DocumentStorageService
{
    public const long MaxBytes = 10 * 1024 * 1024;   // 10 MB

    private readonly string _folder;

    public DocumentStorageService(IWebHostEnvironment env)
    {
        var root = env.WebRootPath ?? Path.Combine(env.ContentRootPath, "wwwroot");
        _folder = Path.Combine(root, "uploads", "documents");
        Directory.CreateDirectory(_folder);
    }

    public async Task<DocumentSaveResult> SaveAsync(IFormFile file)
    {
        if (file.Length == 0) return Fail("The file is empty.");
        if (file.Length > MaxBytes) return Fail("The file is larger than 10 MB.");

        await using var stream = file.OpenReadStream();

        var header = new byte[12];
        var read = await stream.ReadAsync(header.AsMemory(0, 12));
        var extension = DetectExtension(header, read);
        if (extension is null)
            return Fail("Only PDF, JPG, PNG and WebP documents are allowed.");

        var fileName = $"{Guid.NewGuid():N}{extension}";
        var path = Path.Combine(_folder, fileName);

        stream.Seek(0, SeekOrigin.Begin);
        await using var target = File.Create(path);
        await stream.CopyToAsync(target);

        return new DocumentSaveResult
        {
            Url = $"/uploads/documents/{fileName}",
            OriginalFileName = Path.GetFileName(file.FileName)
        };
    }

    public void Delete(string url)
    {
        var name = Path.GetFileName(url);
        if (string.IsNullOrEmpty(name)) return;

        var path = Path.Combine(_folder, name);
        if (File.Exists(path)) File.Delete(path);
    }

    private static string? DetectExtension(byte[] h, int read)
    {
        if (read >= 4 && h[0] == 0x25 && h[1] == 0x50 && h[2] == 0x44 && h[3] == 0x46) return ".pdf";
        if (read >= 3 && h[0] == 0xFF && h[1] == 0xD8 && h[2] == 0xFF) return ".jpg";
        if (read >= 4 && h[0] == 0x89 && h[1] == 0x50 && h[2] == 0x4E && h[3] == 0x47) return ".png";

        if (read >= 12 && h[0] == 0x52 && h[1] == 0x49 && h[2] == 0x46 && h[3] == 0x46
            && h[8] == 0x57 && h[9] == 0x45 && h[10] == 0x42 && h[11] == 0x50) return ".webp";

        return null;
    }

    private static DocumentSaveResult Fail(string message) => new() { Error = message };
}
