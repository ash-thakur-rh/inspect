# Real File System Extraction

The Inspect extension uses **real filesystem extraction** from container images to provide accurate layer-by-layer analysis.

## How It Works

### 1. Container Export
When analyzing an image, the extension:
1. Creates a temporary container from the image
2. Exports the container filesystem using `podman export` or `docker export`
3. Saves the tar archive to a temporary work directory

### 2. Tar Parsing
The exported tar archive is parsed using `tar-stream`:
- Extracts all files and directories
- Preserves permissions and metadata
- Builds a hierarchical file tree

### 3. File Tree Display
The parsed filesystem is displayed in an interactive tree:
- Click folders to expand/collapse
- View file sizes and permissions
- Browse the complete container filesystem

## Work Directory

Temporary files are stored in:
```
${os.tmpdir()}/podman-inspect/
```

For example:
- macOS/Linux: `/tmp/podman-inspect/`
- Windows: `C:\Users\<user>\AppData\Local\Temp\podman-inspect\`

### Cleanup

Temporary files are automatically cleaned up:
- **After extraction**: Each tar file is deleted immediately after parsing
- **On extension deactivation**: All remaining temp files are removed
- **Automatic cleanup**: Files older than 1 hour are periodically cleaned

## Configuration

### Requirements

Real extraction is **always enabled** and requires either:
- **Podman CLI** available in PATH
- **Docker CLI** available in PATH (fallback)

The extension will try Podman first, then Docker if Podman fails.

## Performance Considerations

### Memory Usage
- Large images may require significant memory for tar parsing
- Files are streamed when possible to reduce memory usage
- Very large images (>1GB) may take longer to process

### Disk Usage
- Temporary tar files can be large (same size as container)
- Files are cleaned up immediately after parsing
- Ensure adequate disk space in temp directory

### Extraction Time
Image extraction time depends on:
- Image size (larger images take longer)
- Number of layers
- Disk I/O speed

**Typical times:**
- Small images (alpine, ~5MB): 1-2 seconds
- Medium images (ubuntu, ~70MB): 5-10 seconds
- Large images (node, ~1GB): 30-60 seconds

## Troubleshooting

### Error: "Failed to create container"
**Cause**: Image doesn't exist or Podman Desktop API unavailable

**Solution**:
- Verify the image exists: `podman images`
- Check Podman Desktop version (requires 1.0.0+)

### Error: "Failed to export container"
**Cause**: Neither podman nor docker CLI is available

**Solution**:
- Install Podman: `brew install podman` (macOS)
- Or install Docker Desktop
- Verify CLI works: `podman --version`

### Error: "Tar extraction error"
**Cause**: Corrupted tar file or insufficient memory

**Solution**:
- Check available disk space
- Try with a smaller image first
- Check Podman Desktop logs for details

### Slow extraction
**Cause**: Large image or slow disk

**Solution**:
- Be patient - large images take time
- Test with smaller images first (like alpine:latest)
- Close other applications to free resources
- Ensure sufficient disk space in /tmp directory

## Development

### Testing

```bash
# Build the extension
npm run build

# Load in Podman Desktop
# Analyze a small image like alpine:latest
```

### Requirements for Development

Make sure you have podman or docker installed:
```bash
# Install podman on macOS
brew install podman

# Verify installation
podman --version
```

### Adding Debug Logging

All extraction steps are logged to console:
```
Creating temporary container...
Container created: abc123def456
Exporting container to: /tmp/podman-inspect/export-1234567890-xyz.tar
Running command: podman export abc123def456 -o "/tmp/..."
Tar file size: 12345678 bytes
Parsing tar stream...
Parsed 1234 tar entries
Cleaning up temporary container: abc123def456
```

Open Podman Desktop DevTools to see these logs.

## Architecture

```
LayerAnalyzer
    ↓
TarExtractor.extractContainerFilesystem()
    ↓
1. createTempContainer()  → Podman Desktop API
    ↓
2. exportContainer()      → podman/docker CLI
    ↓
3. parseTarStream()       → tar-stream library
    ↓
4. addEntryToTree()       → Build FileNode tree
    ↓
5. removeContainer()      → Cleanup
```

## Future Enhancements

- [ ] Layer-by-layer extraction (currently exports full container)
- [ ] Incremental diff between layers
- [ ] Whiteout file detection for deleted files
- [ ] File content preview
- [ ] Search within filesystem
- [ ] Export file tree to JSON

## Security Notes

- Temporary files are stored in OS temp directory
- Files are cleaned up automatically
- No sensitive data is persisted
- Container is removed immediately after export
- Read-only operations (no modification of images)
