import * as extensionApi from '@podman-desktop/api';
import { ImageAnalysis } from '../types';

export class InspectPanel implements extensionApi.Disposable {
  private panel: extensionApi.WebviewPanel | undefined;
  private extensionContext: extensionApi.ExtensionContext;

  constructor(extensionContext: extensionApi.ExtensionContext) {
    this.extensionContext = extensionContext;
  }

  showAnalysis(analysis: ImageAnalysis): void {
    console.log('Showing analysis for image:', analysis.imageName);
    console.log('Number of layers:', analysis.layers.length);
    console.log('Layer details:', JSON.stringify(analysis.layers, null, 2));

    if (!this.panel) {
      this.panel = extensionApi.window.createWebviewPanel(
        'inspectImageAnalysis',
        `Inspect: ${analysis.imageName}`,
        {},
      );

      this.panel.onDidDispose(() => {
        this.panel = undefined;
      });
    }

    const htmlContent = this.getWebviewContent(analysis);
    console.log('Setting webview HTML (first 500 chars):', htmlContent.substring(0, 500));
    console.log('HTML contains layers section:', htmlContent.includes('<div class="layers">'));
    console.log('HTML layers count in content:', (htmlContent.match(/class="layer"/g) || []).length);

    this.panel.webview.html = htmlContent;
    this.panel.reveal();
  }

  private getWebviewContent(analysis: ImageAnalysis): string {
    console.log('Generating webview content...');
    console.log('Layers to render:', analysis.layers.length);

    const efficiencyClass = analysis.efficiencyScore >= 80 ? 'good' : analysis.efficiencyScore >= 60 ? 'medium' : 'poor';

    // Generate layers HTML
    const layersHtml = analysis.layers
      .map((layer, index) => {
        console.log(`Generating HTML for layer ${index}:`, layer.layer.command);
        const layerId = layer.layer.id ? layer.layer.id.substring(0, 12) : 'unknown';
        return `
                <div class="layer" id="layer-${index}">
                    <div class="layer-header" onclick="toggleLayer(${index})">
                        <span class="layer-index">#${index}</span>
                        <span class="layer-id">${layerId}</span>
                        <span class="layer-command">${this.escapeHtml(layer.layer.command || 'N/A')}</span>
                        <span class="layer-size">${this.formatBytes(layer.totalSize)}</span>
                    </div>
                    <div class="layer-details">
                        <div class="layer-stats">
                            <div class="layer-stat">
                                <span class="stat-label">Added:</span>
                                <span class="stat-value">${layer.filesAdded} files (${this.formatBytes(layer.sizeAdded)})</span>
                            </div>
                            <div class="layer-stat">
                                <span class="stat-label">Modified:</span>
                                <span class="stat-value">${layer.filesModified} files (${this.formatBytes(layer.sizeModified)})</span>
                            </div>
                            <div class="layer-stat">
                                <span class="stat-label">Removed:</span>
                                <span class="stat-value">${layer.filesRemoved} files (${this.formatBytes(layer.sizeRemoved)})</span>
                            </div>
                            <div class="layer-stat">
                                <span class="stat-label">Wasted:</span>
                                <span class="stat-value">${this.formatBytes(layer.wastedSize)}</span>
                            </div>
                        </div>

                        ${layer.layer.createdBy ? `<div class="code">${this.escapeHtml(layer.layer.createdBy)}</div>` : ''}

                        <p class="info-text" style="margin-top: 10px;">
                            <strong>Layer ID:</strong> ${this.escapeHtml(layer.layer.id)}<br>
                            <strong>Created:</strong> ${layer.layer.created || 'Unknown'}
                        </p>

                        <h3 style="color: #dcdcaa; margin-top: 20px; margin-bottom: 10px;">File System</h3>
                        <div class="file-tree">
                            ${this.renderFileTree(layer.fileTree, index)}
                        </div>
                    </div>
                </div>
            `;
      })
      .join('');

    console.log('Generated layers HTML length:', layersHtml.length);

    return `<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline';">
    <title>Image Analysis</title>
    <style>
        * {
            margin: 0;
            padding: 0;
            box-sizing: border-box;
        }

        body {
            font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
            background: #1e1e1e;
            color: #d4d4d4;
            padding: 20px;
            line-height: 1.6;
        }

        .container {
            max-width: 1400px;
            margin: 0 auto;
        }

        h1 {
            color: #569cd6;
            margin-bottom: 10px;
            font-size: 24px;
        }

        h2 {
            color: #4ec9b0;
            margin-top: 30px;
            margin-bottom: 15px;
            font-size: 20px;
            border-bottom: 1px solid #404040;
            padding-bottom: 8px;
        }

        h3 {
            color: #dcdcaa;
            margin-top: 20px;
            margin-bottom: 10px;
            font-size: 16px;
        }

        .summary {
            background: #252526;
            border-left: 4px solid #569cd6;
            padding: 20px;
            margin: 20px 0;
            border-radius: 4px;
        }

        .metrics {
            display: grid;
            grid-template-columns: repeat(auto-fit, minmax(250px, 1fr));
            gap: 15px;
            margin: 20px 0;
        }

        .metric {
            background: #252526;
            padding: 15px;
            border-radius: 4px;
            border-left: 3px solid #4ec9b0;
        }

        .metric-label {
            color: #858585;
            font-size: 12px;
            text-transform: uppercase;
            margin-bottom: 5px;
        }

        .metric-value {
            font-size: 24px;
            font-weight: bold;
            color: #d4d4d4;
        }

        .efficiency-score {
            font-size: 36px;
        }

        .efficiency-score.good {
            color: #4ec9b0;
        }

        .efficiency-score.medium {
            color: #dcdcaa;
        }

        .efficiency-score.poor {
            color: #f48771;
        }

        .layers {
            margin: 20px 0;
        }

        .layer {
            background: #252526;
            margin: 10px 0;
            border-radius: 4px;
            overflow: hidden;
            border: 1px solid #3e3e42;
        }

        .layer-header {
            padding: 15px;
            cursor: pointer;
            display: flex;
            justify-content: space-between;
            align-items: center;
            background: #2d2d30;
        }

        .layer-header:hover {
            background: #333337;
        }

        .layer-index {
            background: #569cd6;
            color: white;
            padding: 4px 12px;
            border-radius: 3px;
            font-weight: bold;
            font-size: 14px;
            min-width: 60px;
            text-align: center;
        }

        .layer-id {
            font-family: 'Consolas', 'Monaco', monospace;
            color: #858585;
            font-size: 11px;
            margin-left: 10px;
            padding: 2px 6px;
            background: rgba(133, 133, 133, 0.1);
            border-radius: 3px;
        }

        .layer-command {
            flex: 1;
            margin: 0 15px;
            font-family: 'Consolas', 'Monaco', monospace;
            font-size: 13px;
            overflow: hidden;
            text-overflow: ellipsis;
            white-space: nowrap;
        }

        .layer-size {
            color: #858585;
            font-size: 13px;
            min-width: 100px;
            text-align: right;
        }

        .layer-details {
            padding: 15px;
            border-top: 1px solid #3e3e42;
            display: none;
        }

        .layer.expanded .layer-details {
            display: block;
        }

        .layer-stats {
            display: flex;
            gap: 20px;
            margin-bottom: 10px;
        }

        .layer-stat {
            font-size: 13px;
        }

        .stat-label {
            color: #858585;
        }

        .stat-value {
            color: #4ec9b0;
            font-weight: bold;
        }

        .code {
            background: #1e1e1e;
            padding: 10px;
            border-radius: 3px;
            font-family: 'Consolas', 'Monaco', monospace;
            font-size: 12px;
            overflow-x: auto;
            margin-top: 10px;
        }

        .info-text {
            color: #858585;
            font-size: 14px;
            font-style: italic;
        }

        .badge {
            display: inline-block;
            padding: 2px 8px;
            border-radius: 3px;
            font-size: 11px;
            font-weight: bold;
            margin-right: 5px;
        }

        .badge-success {
            background: #4ec9b0;
            color: #1e1e1e;
        }

        .badge-warning {
            background: #dcdcaa;
            color: #1e1e1e;
        }

        .badge-error {
            background: #f48771;
            color: #1e1e1e;
        }

        .progress-bar {
            background: #3e3e42;
            height: 20px;
            border-radius: 10px;
            overflow: hidden;
            margin-top: 10px;
        }

        .progress-fill {
            background: linear-gradient(90deg, #569cd6, #4ec9b0);
            height: 100%;
            transition: width 0.3s ease;
        }

        /* File Tree Styles */
        .file-tree {
            background: #1e1e1e;
            border: 1px solid #3e3e42;
            border-radius: 4px;
            padding: 10px;
            max-height: 500px;
            overflow-y: auto;
            font-family: 'Consolas', 'Monaco', monospace;
            font-size: 13px;
        }

        .file-tree-item {
            padding: 4px 0;
            cursor: pointer;
            user-select: none;
        }

        .file-tree-item:hover {
            background: rgba(78, 201, 176, 0.1);
        }

        .file-tree-indent {
            display: inline-block;
            width: 20px;
        }

        .file-tree-icon {
            display: inline-block;
            width: 20px;
            text-align: center;
            margin-right: 5px;
        }

        .file-tree-name {
            color: #d4d4d4;
        }

        .file-tree-name.directory {
            color: #4ec9b0;
            font-weight: bold;
        }

        .file-tree-name.file {
            color: #d4d4d4;
        }

        .file-tree-size {
            color: #858585;
            margin-left: 10px;
            font-size: 11px;
        }

        .file-tree-mode {
            color: #858585;
            margin-left: 10px;
            font-size: 11px;
        }

        .file-tree-children {
            display: none;
        }

        .file-tree-item.expanded > .file-tree-children {
            display: block;
        }

        .file-tree-toggle {
            display: inline-block;
            width: 12px;
            color: #858585;
            cursor: pointer;
        }

        .file-tree-item.expanded > .file-tree-toggle::before {
            content: '▼';
        }

        .file-tree-item.collapsed > .file-tree-toggle::before {
            content: '▶';
        }

        .file-tree-item.no-children > .file-tree-toggle {
            visibility: hidden;
        }
    </style>
</head>
<body>
    <div class="container">
        <h1>Image Analysis: ${this.escapeHtml(analysis.imageName)}</h1>
        <p class="info-text">Image ID: ${this.escapeHtml(analysis.imageId.substring(0, 12))}</p>

        <div class="summary">
            <h2>Efficiency Summary</h2>
            <div class="metrics">
                <div class="metric">
                    <div class="metric-label">Efficiency Score</div>
                    <div class="metric-value efficiency-score ${efficiencyClass}">
                        ${analysis.efficiencyScore.toFixed(1)}%
                    </div>
                </div>
                <div class="metric">
                    <div class="metric-label">Total Size</div>
                    <div class="metric-value">${this.formatBytes(analysis.totalSize)}</div>
                </div>
                <div class="metric">
                    <div class="metric-label">Wasted Space</div>
                    <div class="metric-value">${this.formatBytes(analysis.wastedSpace)}</div>
                </div>
                <div class="metric">
                    <div class="metric-label">Total Files</div>
                    <div class="metric-value">${analysis.fileCount.toLocaleString()}</div>
                </div>
            </div>

            <h3>Space Utilization</h3>
            <div class="progress-bar">
                <div class="progress-fill" style="width: ${analysis.efficiencyScore}%"></div>
            </div>
        </div>

        <h2>Layers (${analysis.layers.length})</h2>
        <p class="info-text">Click on a layer to view details</p>

        <div class="layers">
            ${layersHtml}
            ${analysis.layers.length === 0 ? '<p class="info-text">No layers found in this image.</p>' : ''}
        </div>

        <h2>Recommendations</h2>
        <div class="summary">
            ${this.getRecommendations(analysis)
              .map(
                rec => `
                <p style="margin-bottom: 10px;">• ${this.escapeHtml(rec)}</p>
            `,
              )
              .join('')}
        </div>
    </div>

    <script>
        console.log('Webview loaded!');
        console.log('Analysis data - Layers:', ${analysis.layers.length});
        console.log('Analysis data - Image:', '${this.escapeHtml(analysis.imageName)}');

        function toggleLayer(index) {
            console.log('Toggling layer:', index);
            const layer = document.getElementById('layer-' + index);
            if (layer) {
                layer.classList.toggle('expanded');
                console.log('Layer toggled, expanded:', layer.classList.contains('expanded'));
            } else {
                console.error('Layer element not found:', 'layer-' + index);
            }
        }

        function toggleFileTree(nodeId) {
            const node = document.getElementById(nodeId);
            if (node) {
                if (node.classList.contains('expanded')) {
                    node.classList.remove('expanded');
                    node.classList.add('collapsed');
                } else if (node.classList.contains('collapsed')) {
                    node.classList.remove('collapsed');
                    node.classList.add('expanded');
                }
            }
        }

        // Log all layer elements on page load
        window.addEventListener('DOMContentLoaded', function() {
            console.log('DOM loaded');
            const layerElements = document.querySelectorAll('.layer');
            console.log('Found layer elements:', layerElements.length);
            layerElements.forEach((el, i) => {
                console.log('Layer', i, 'ID:', el.id);
            });
        });
    </script>
</body>
</html>`;
  }

  private formatBytes(bytes: number): string {
    if (bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB', 'TB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  }

  private escapeHtml(text: string): string {
    const map: { [key: string]: string } = {
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#039;',
    };
    return text.replace(/[&<>"']/g, m => map[m]);
  }

  private renderFileTree(node: any, layerIndex: number, depth: number = 0): string {
    if (!node || !node.children || node.children.size === 0) {
      return '<p class="info-text">No files to display</p>';
    }

    let html = '';
    const indent = '  '.repeat(depth);

    // Convert Map to array for iteration
    const children = Array.from(node.children.values()) as any[];

    for (const child of children) {
      const hasChildren = child.isDirectory && child.children && child.children.size > 0;
      const itemClass = hasChildren ? 'collapsed' : 'no-children';
      const icon = child.isDirectory ? '📁' : '📄';
      const nameClass = child.isDirectory ? 'directory' : 'file';
      const nodeId = `file-${layerIndex}-${(child.path as string).replace(/\//g, '-')}`;

      html += `
        <div class="file-tree-item ${itemClass}" id="${nodeId}" data-path="${this.escapeHtml(child.path as string)}">
          ${indent}<span class="file-tree-toggle" onclick="toggleFileTree('${nodeId}')"></span>
          <span class="file-tree-icon">${icon}</span>
          <span class="file-tree-name ${nameClass}">${this.escapeHtml(child.name as string)}</span>
          <span class="file-tree-mode">${this.escapeHtml(child.mode as string)}</span>
          ${!child.isDirectory ? `<span class="file-tree-size">${this.formatBytes(child.size as number)}</span>` : ''}
          ${hasChildren ? `<div class="file-tree-children">${this.renderFileTree(child, layerIndex, depth + 1)}</div>` : ''}
        </div>`;
    }

    return html;
  }

  private getRecommendations(analysis: ImageAnalysis): string[] {
    const recommendations: string[] = [];

    if (analysis.efficiencyScore < 80) {
      recommendations.push('Image efficiency is below 80%. Consider optimizing your Dockerfile.');
    }

    const wastedPercentage = (analysis.wastedSpace / analysis.totalSize) * 100;
    if (wastedPercentage > 20) {
      recommendations.push(
        `${wastedPercentage.toFixed(1)}% of image size is wasted. Clean up files in the same layer where they're created.`,
      );
    }

    // Check for many small layers
    if (analysis.layers.length > 20) {
      recommendations.push(
        `Image has ${analysis.layers.length} layers. Consider combining RUN commands to reduce layer count.`,
      );
    }

    // Check for large individual layers
    const largeLayers = analysis.layers.filter(l => l.totalSize > 100 * 1024 * 1024); // > 100MB
    if (largeLayers.length > 0) {
      recommendations.push(
        `Found ${largeLayers.length} large layers (>100MB). Consider splitting installation steps or using multi-stage builds.`,
      );
    }

    if (recommendations.length === 0) {
      recommendations.push('Image is well optimized! Great job!');
    }

    return recommendations;
  }

  dispose(): void {
    if (this.panel) {
      this.panel.dispose();
    }
  }
}
