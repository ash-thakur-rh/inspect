# Development Guide

## Architecture Overview

The Inspect extension is built with a modular architecture:

```
inspect/
├── src/
│   ├── extension.ts              # Main extension entry point
│   ├── types/
│   │   └── index.ts             # TypeScript interfaces and types
│   ├── analyzers/
│   │   ├── image-analyzer.ts    # Main image analysis orchestrator
│   │   ├── layer-analyzer.ts    # Individual layer analysis
│   │   ├── filesystem-parser.ts # File tree parsing from layers
│   │   └── efficiency-calculator.ts # Space efficiency metrics
│   ├── ui/
│   │   └── inspect-panel.ts     # Webview panel for displaying results
│   └── utils/
│       └── format.ts            # Formatting utilities
```

## Key Components

### 1. Extension Entry Point (`extension.ts`)
- Registers the `inspect.analyzeImage` command
- Creates and manages the InspectPanel
- Handles extension lifecycle (activate/deactivate)

### 2. Image Analyzer (`image-analyzer.ts`)
- Main orchestrator for image analysis
- Uses Podman Desktop API to inspect images
- Coordinates layer analysis and efficiency calculations

### 3. Layer Analyzer (`layer-analyzer.ts`)
- Analyzes individual image layers
- Builds file trees for each layer
- Tracks file changes (added, modified, removed)

### 4. File System Parser (`filesystem-parser.ts`)
- Parses tar archive entries from layers
- Builds hierarchical file trees
- Merges file trees across layers to track changes

### 5. Efficiency Calculator (`efficiency-calculator.ts`)
- Calculates wasted space metrics
- Computes efficiency scores
- Identifies duplicated files
- Generates optimization recommendations

### 6. Inspect Panel (`inspect-panel.ts`)
- Creates webview to display analysis results
- Provides interactive UI for exploring layers
- Shows metrics, recommendations, and layer details

## Key Features to Implement

### Phase 1: Core Functionality (Current)
- [x] Basic extension structure
- [x] Image inspection API integration
- [x] Layer analysis framework
- [x] Basic UI panel
- [ ] Actual layer extraction (tar parsing)

### Phase 2: Advanced Features
- [ ] Real tar archive extraction and parsing
- [ ] Interactive file tree browser
- [ ] Diff view between layers
- [ ] Export analysis reports
- [ ] CI integration mode

### Phase 3: Optimizations
- [ ] Caching layer analysis
- [ ] Parallel layer processing
- [ ] Incremental analysis
- [ ] Performance profiling

## Development Workflow

### Prerequisites
```bash
# Install dependencies
npm install
```

### Building
```bash
# Development build with watch mode
npm run watch

# Production build
npm run build
```

### Testing
```bash
# Run tests
npm test

# Run tests in watch mode
npm run test:watch
```

### Linting and Formatting
```bash
# Check formatting
npm run format:check

# Fix formatting
npm run format:fix
```

### Installing in Podman Desktop
1. Build the extension: `npm run build`
2. Open Podman Desktop
3. Go to Settings → Extensions
4. Click "Install extension from folder"
5. Select the `inspect` directory
6. The extension will be loaded

### Debugging
1. Build the extension in watch mode: `npm run watch`
2. Open Podman Desktop with developer tools
3. Check the Console for logs
4. Reload the extension after code changes

## Working with Podman Desktop API

### Inspecting Images
```typescript
const imageInfo = await extensionApi.containerEngine.inspectImage(engineId, imageId);
```

### Creating Webview Panels
```typescript
const panel = extensionApi.window.createWebviewPanel(
  'viewType',
  'Panel Title',
  extensionApi.ViewColumn.Two,
  { enableScripts: true }
);
```

### Showing Progress
```typescript
await extensionApi.window.withProgress(
  { location: extensionApi.ProgressLocation.TASK_WIDGET, title: 'Analyzing...' },
  async () => {
    // Your work here
  }
);
```

## TODO: Layer Extraction Implementation

The current implementation has a placeholder for layer extraction. To fully implement this:

1. **Extract layer tarballs** from the image using Podman/Docker
2. **Parse tar archives** to build file trees
3. **Track changes** across layers using whiteout files
4. **Calculate sizes** accurately for each file

Example approach:
```typescript
// Create a temporary container
const container = await containerEngine.createContainer(engineId, {
  Image: imageId,
  Cmd: ['/bin/sh'],
});

// Export the container filesystem
const tarStream = await containerEngine.exportContainer(engineId, container.id);

// Parse the tar stream
const fileTree = await parseTarStream(tarStream);

// Clean up
await containerEngine.removeContainer(engineId, container.id);
```

## Contributing

When adding new features:
1. Add proper TypeScript types in `src/types/`
2. Write unit tests for business logic
3. Update this documentation
4. Follow the existing code style (use Prettier)
5. Add error handling and logging

## Performance Considerations

- Layer extraction can be slow for large images
- Consider implementing caching for analyzed layers
- Use streaming for tar parsing to handle large layers
- Show progress indicators for long-running operations

## Security Considerations

- Validate all user inputs
- Sanitize HTML content in webviews
- Be careful with executing external commands
- Don't expose sensitive container information
