# Troubleshooting Guide

## Real Extraction Only

**The extension now uses ONLY real extraction** - no sample data fallback:
- Requires `podman` or `docker` CLI in PATH
- Extracts actual filesystem from container images
- Shows accurate layer-by-layer file changes
- Displays real file sizes in MB/KB format

### Verify It's Working

1. **Rebuild the extension:**
   ```bash
   npm run build
   ```

2. **Reload in Podman Desktop:**
   - Settings → Extensions → Reload

3. **Check console logs:**
   ```
   LayerAnalyzer initialized - Real extraction enabled
   Analyzing 5 layers using layer-by-layer extraction...
   Exporting image with all layers...
   Found podman at: /opt/homebrew/bin/podman
   ✓ Image save successful, file size: 5242880 bytes
   Extracting layers from saved image...
   Found 5 layer tars
   Layer 0: 1234 added, 0 modified, 0 removed, 5242880 bytes
   ```

4. **Check the UI:**
   - Layer header should show actual sizes: `#0  [abc123...]  CMD [...] 5.2 MB`
   - Layer stats show: "Added: 1234 files (5.2 MB)"
   - Total size metric shows sum of all layers
   - File system browser shows actual container files

### If Extraction Fails

**Check browser console:**
- Open Podman Desktop DevTools (Cmd+Option+I on Mac)
- Look for errors like "podman: command not found"
- Check the error message for details

## Issue: Podman Export Failing

### Prerequisites

Real extraction **requires** either:
- **Podman CLI** in PATH
- **Docker CLI** in PATH (fallback)

**Verify installation:**
```bash
# Check podman CLI
podman --version
# Or check docker CLI
docker --version
```

**Install if missing:**
```bash
# macOS
brew install podman
# Or install Docker Desktop
```

### Common Export Errors

#### Error: "container not found"
**Cause**: Temporary container wasn't created

**Check:**
- Podman Desktop is running
- Image exists: `podman images`

#### Error: "command not found: podman"
**Cause**: Neither podman nor docker CLI installed

**Solution:**
- macOS: `brew install podman`
- Or use Docker Desktop
- Keep real extraction disabled (use sample data)

#### Error: "permission denied"
**Cause**: Can't write to temp directory

**Check:**
```bash
ls -la /tmp/podman-inspect/
```

**Fix:**
```bash
mkdir -p /tmp/podman-inspect
chmod 755 /tmp/podman-inspect
```

## Layer Size Calculation

### How It Works

**Real Extraction Process:**
```
1. Export entire image using 'podman save image -o /tmp/image.tar'
2. Extract individual layer tar files from the image tar
3. Parse each layer tar to build filesystem tree
4. Compare consecutive layers to detect changes (added/modified/removed)
5. Calculate sizes for each change type
6. Display accurate layer-by-layer metrics
```

### What You'll See

Each layer shows:
- **Added files**: Count and total size (e.g., "15 files (3.1 MB)")
- **Modified files**: Count and total size (e.g., "2 files (450 KB)")
- **Removed files**: Count and total size (e.g., "1 files (120 KB)")
- **Wasted space**: Total wasted from modifications and removals
- **Total layer size**: Actual size of the layer

## Console Log Reference

### Normal Operation
```
===================================
INSPECT EXTENSION ACTIVATING...
===================================
LayerAnalyzer initialized - Real extraction enabled
===================================
INSPECT EXTENSION ACTIVATED SUCCESSFULLY!
===================================

=== INSPECT COMMAND TRIGGERED ===
Starting image analysis...
Analyzing image sha256:abc123... on engine podman
Image info received: {...}
Extracting layers from image info...
Extracted 5 layers
Starting layer analysis...
Analyzing 5 layers using layer-by-layer extraction...
Exporting image with all layers...
Exporting image to: /tmp/podman-inspect/image-save-1234567890-xyz.tar
Found podman at: /opt/homebrew/bin/podman
✓ Image save successful, file size: 52428800 bytes
Extracting layers from saved image...
Extracting layer tar: abc123.../layer.tar -> /tmp/podman-inspect/layer-0-xyz.tar
Extracting layer tar: def456.../layer.tar -> /tmp/podman-inspect/layer-1-xyz.tar
...
Found 5 layer tars
Parsing layer 0: /tmp/podman-inspect/layer-0-xyz.tar
  Layer 0: Parsed 1234 entries
Parsing layer 1: /tmp/podman-inspect/layer-1-xyz.tar
  Layer 1: Parsed 567 entries
...
Applying layer diffs...
Layer 0: 1234 added, 0 modified, 0 removed, 5242880 bytes
Layer 1: 45 added, 2 modified, 0 removed, 450000 bytes
Layer 2: 10 added, 0 modified, 1 removed, 120000 bytes
...

Analysis complete. Results: {
  imageName: "alpine:latest",
  layerCount: 5,
  totalSize: 5812880,
  efficiencyScore: 92.5
}
```

### Error States

#### Extraction Failed
```
LayerAnalyzer initialized - Real extraction enabled
Analyzing 5 layers using layer-by-layer extraction...
Exporting image with all layers...
Failed to save image: Command failed: podman save...
Error: /bin/sh: podman: command not found

ERROR: Failed to analyze layers
```

## Quick Fixes

### Reset Everything
```bash
# Clean build
rm -rf dist/ node_modules/
npm install
npm run build

# Clean temp files
rm -rf /tmp/podman-inspect/

# Restart Podman Desktop
```

### Verify Podman Installation
```bash
# Check if podman is installed and in PATH
which podman
podman --version

# If not found, install it
brew install podman  # macOS
```

### Debug Mode
Enable all console logging in Podman Desktop DevTools (Cmd+Option+I) to see detailed execution flow and error messages.

## Getting Help

If issues persist:

1. **Collect logs:**
   - Copy console output from Podman Desktop DevTools
   - Note your Podman Desktop version
   - Note your OS version

2. **Check these files:**
   - `dist/extension.js` exists
   - `package.json` has correct main entry
   - No TypeScript errors in build output

3. **Verify basics:**
   - Extension loads (check Settings → Extensions)
   - Menu appears on images
   - Webview opens when clicked

4. **Report issue:**
   - Include console logs
   - Include steps to reproduce
   - Include image name being analyzed
