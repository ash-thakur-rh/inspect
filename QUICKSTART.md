# Quick Start Guide

Get up and running with the Inspect extension in 5 minutes!

## Installation

### Step 1: Install Dependencies

```bash
npm install
```

### Step 2: Build the Extension

```bash
npm run build
```

You should see output like:
```
vite v5.x.x building for production...
✓ built in XXXms
```

### Step 3: Install in Podman Desktop

1. Open **Podman Desktop**
2. Click on the **Settings** icon (⚙️) in the left sidebar
3. Navigate to **Extensions**
4. Click **"Install extension from folder"**
5. Browse to and select the `inspect` directory (where you cloned this repo)
6. Click **"Install"** or **"Open"**

The extension should now appear in your installed extensions list!

## First Analysis

### Step 1: Get a Test Image

If you don't have any images, pull a simple one:

```bash
podman pull alpine:latest
```

Or use any existing image you have.

### Step 2: Open Podman Desktop Images View

1. Click on **Images** in the left sidebar
2. Find the image you want to analyze (e.g., `alpine:latest`)

### Step 3: Run the Analysis

1. Look for the image in the list
2. Click the **⋮** (three dots) menu next to the image
3. Select **"Inspect Layers"** from the menu

### Step 4: View Results

A new panel will open showing:
- **Efficiency Score**: How well-optimized your image is
- **Total Size**: The complete image size
- **Wasted Space**: How much space could be saved
- **Layer Details**: Click any layer to see what it contains

## Understanding Your First Analysis

### What to Look For

1. **Efficiency Score**
   - Green (90-100%): Your image is well-optimized!
   - Yellow (80-89%): Good, but there's room for improvement
   - Orange (60-79%): Consider optimizing
   - Red (<60%): Significant optimization needed

2. **Wasted Space**
   - This shows space consumed by:
     - Files deleted in later layers
     - Files modified across layers
     - Duplicate files

3. **Layer Count**
   - More layers = more overhead
   - Consider combining related commands

### Example: Analyzing Alpine

When you analyze Alpine Linux, you should see:
```
Efficiency Score: 95-100%
Total Size: ~7MB
Wasted Space: <100KB
Layers: 1
```

This is a well-optimized image!

## Try an Inefficient Image

Create a test Dockerfile to see the analyzer in action:

```dockerfile
# Create a file called Dockerfile.test
FROM ubuntu:22.04
RUN apt-get update
RUN apt-get install -y curl
RUN apt-get install -y wget
RUN curl -O https://example.com/file.txt || true
RUN rm -rf /var/lib/apt/lists/*
```

Build it:
```bash
podman build -f Dockerfile.test -t test-inefficient:latest .
```

Analyze it:
1. Go to Images in Podman Desktop
2. Find `test-inefficient:latest`
3. Click "Inspect Layers"

You should see:
- Lower efficiency score (60-70%)
- Multiple layers
- Recommendations to combine RUN commands

## Optimize and Compare

Now create an optimized version:

```dockerfile
# Create Dockerfile.optimized
FROM ubuntu:22.04
RUN apt-get update && \
    apt-get install -y curl wget && \
    curl -O https://example.com/file.txt || true && \
    rm -rf /var/lib/apt/lists/*
```

Build and analyze:
```bash
podman build -f Dockerfile.optimized -t test-optimized:latest .
```

Compare the results:
- **Inefficient**: Multiple layers, higher wasted space
- **Optimized**: Fewer layers, better efficiency score

## Development Workflow

If you want to modify the extension:

### 1. Make Changes

Edit files in the `src/` directory

### 2. Rebuild

```bash
npm run build
```

Or use watch mode for auto-rebuild:
```bash
npm run watch
```

### 3. Reload Extension

In Podman Desktop:
1. Go to Settings → Extensions
2. Find the Inspect extension
3. Click **"Reload"** or restart Podman Desktop

## Common Issues

### Extension Doesn't Appear

**Solution**: Make sure you built the extension first:
```bash
npm run build
ls dist/  # Should show extension.js
```

### Analysis Fails

**Solution**: Check that:
1. The image exists: `podman images`
2. You have the latest version of Podman Desktop
3. Check the Podman Desktop logs for errors

### UI Doesn't Load

**Solution**:
1. Open Podman Desktop developer tools (if available)
2. Check for JavaScript errors in the console
3. Try reloading the extension

## Next Steps

- Read [EXAMPLES.md](examples/EXAMPLES.md) for detailed optimization examples
- Check [DEVELOPMENT.md](DEVELOPMENT.md) for architecture details
- See [CONTRIBUTING.md](CONTRIBUTING.md) to contribute
- Explore the [README.md](README.md) for full documentation

## Need Help?

- Check existing [GitHub Issues](https://github.com/ash-thakur-rh/inspect/issues)
- Read the [FAQ](README.md#faq) in the README
- Join the discussion in [GitHub Discussions](https://github.com/ash-thakur-rh/inspect/discussions)

---

Happy inspecting! 🔍
