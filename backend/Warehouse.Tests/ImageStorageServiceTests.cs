using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Http;
using Microsoft.Extensions.FileProviders;
using Warehouse.Api.Services;

namespace Warehouse.Tests;

public class ImageStorageServiceTests
{
    [Fact]
    public async Task SaveAsync_accepts_png_by_file_signature_and_uses_random_upload_name()
    {
        using var sandbox = new TempWebRoot();
        var service = new ImageStorageService(sandbox.Environment);
        var file = CreateFormFile("not-really.txt", "text/plain", PngBytes());

        var result = await service.SaveAsync(file);

        Assert.Null(result.Error);
        Assert.NotNull(result.Url);
        Assert.StartsWith("/uploads/", result.Url);
        Assert.EndsWith(".png", result.Url);
        Assert.True(File.Exists(Path.Combine(sandbox.WebRootPath, result.Url.TrimStart('/').Replace('/', Path.DirectorySeparatorChar))));
    }

    [Fact]
    public async Task SaveAsync_rejects_unknown_file_signature()
    {
        using var sandbox = new TempWebRoot();
        var service = new ImageStorageService(sandbox.Environment);
        var file = CreateFormFile("fake.png", "image/png", new byte[] { 1, 2, 3, 4, 5 });

        var result = await service.SaveAsync(file);

        Assert.False(result.Success);
        Assert.Equal("Only JPG, PNG and WebP images are allowed.", result.Error);
    }

    [Fact]
    public async Task SaveAsync_rejects_files_larger_than_limit()
    {
        using var sandbox = new TempWebRoot();
        var service = new ImageStorageService(sandbox.Environment);
        var bytes = new byte[ImageStorageService.MaxBytes + 1];
        var file = CreateFormFile("large.png", "image/png", bytes);

        var result = await service.SaveAsync(file);

        Assert.False(result.Success);
        Assert.Equal("The file is larger than 5 MB.", result.Error);
    }

    [Fact]
    public async Task Delete_removes_saved_upload()
    {
        using var sandbox = new TempWebRoot();
        var service = new ImageStorageService(sandbox.Environment);
        var saved = await service.SaveAsync(CreateFormFile("photo.webp", "image/webp", WebpBytes()));
        var path = Path.Combine(sandbox.WebRootPath, saved.Url!.TrimStart('/').Replace('/', Path.DirectorySeparatorChar));

        service.Delete(saved.Url);

        Assert.False(File.Exists(path));
    }

    private static FormFile CreateFormFile(string fileName, string contentType, byte[] bytes)
    {
        var stream = new MemoryStream(bytes);
        return new FormFile(stream, 0, bytes.Length, "file", fileName)
        {
            Headers = new HeaderDictionary(),
            ContentType = contentType
        };
    }

    private static byte[] PngBytes() =>
        new byte[] { 0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A, 0x00, 0x00, 0x00, 0x0D };

    private static byte[] WebpBytes() =>
        new byte[] { 0x52, 0x49, 0x46, 0x46, 0x01, 0x00, 0x00, 0x00, 0x57, 0x45, 0x42, 0x50 };

    private sealed class TempWebRoot : IDisposable
    {
        public TempWebRoot()
        {
            WebRootPath = Path.Combine(Path.GetTempPath(), "warehouse-tests", Guid.NewGuid().ToString("N"));
            Directory.CreateDirectory(WebRootPath);
            Environment = new TestWebHostEnvironment(WebRootPath);
        }

        public string WebRootPath { get; }
        public IWebHostEnvironment Environment { get; }

        public void Dispose()
        {
            if (Directory.Exists(WebRootPath))
                Directory.Delete(WebRootPath, recursive: true);
        }
    }

    private sealed class TestWebHostEnvironment : IWebHostEnvironment
    {
        public TestWebHostEnvironment(string webRootPath)
        {
            WebRootPath = webRootPath;
            ContentRootPath = Path.GetDirectoryName(webRootPath)!;
            WebRootFileProvider = new PhysicalFileProvider(WebRootPath);
            ContentRootFileProvider = new PhysicalFileProvider(ContentRootPath);
        }

        public string ApplicationName { get; set; } = "Warehouse.Tests";
        public IFileProvider ContentRootFileProvider { get; set; }
        public string ContentRootPath { get; set; }
        public string EnvironmentName { get; set; } = "Development";
        public string WebRootPath { get; set; }
        public IFileProvider WebRootFileProvider { get; set; }
    }
}
