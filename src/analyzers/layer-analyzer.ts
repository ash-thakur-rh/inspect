import { ImageLayer, LayerAnalysis, FileNode, FileChangeType } from '../types';
import { TarExtractor } from './tar-extractor';
import { PodmanExporter } from './podman-export';
import { ImageLayerExtractor } from './image-layer-extractor';

export class LayerAnalyzer {
  private tarExtractor: TarExtractor;
  private podmanExporter: PodmanExporter;
  private layerExtractor: ImageLayerExtractor;

  constructor() {
    this.tarExtractor = new TarExtractor();
    this.podmanExporter = new PodmanExporter();
    this.layerExtractor = new ImageLayerExtractor();
    console.log('LayerAnalyzer initialized - Real extraction enabled');
  }

  /**
   * Analyze all layers at once using podman save
   * This is more efficient than analyzing layers individually
   */
  async analyzeLayers(
    engineId: string,
    imageId: string,
    layers: ImageLayer[],
  ): Promise<LayerAnalysis[]> {
    console.log(`Analyzing ${layers.length} layers using layer-by-layer extraction...`);

    // Export entire image with all layers using podman save
    console.log('Exporting image with all layers...');
    const imageTarPath = await this.podmanExporter.exportImageWithLayers(engineId, imageId);

    // Extract and parse individual layers
    const layerTrees = await this.layerExtractor.extractLayers(imageTarPath, layers.length);

    // Cleanup the image tar
    const { WorkDirectory } = await import('../utils/workdir');
    const workDir = new WorkDirectory();
    await workDir.cleanupFile(imageTarPath);

    // Create analysis for each layer
    const analyses: LayerAnalysis[] = [];
    for (let i = 0; i < layers.length; i++) {
      const layer = layers[i];
      const fileTree = layerTrees[i] || this.createEmptyRoot(i);
      const stats = this.calculateLayerStats(fileTree);

      console.log(`Layer ${i}: ${stats.filesAdded} added, ${stats.filesModified} modified, ${stats.filesRemoved} removed, ${stats.totalSize} bytes`);

      analyses.push({
        layer,
        index: i,
        filesAdded: stats.filesAdded,
        filesModified: stats.filesModified,
        filesRemoved: stats.filesRemoved,
        sizeAdded: stats.sizeAdded,
        sizeModified: stats.sizeModified,
        sizeRemoved: stats.sizeRemoved,
        totalSize: stats.totalSize,
        wastedSize: stats.wastedSize,
        fileTree,
      });
    }

    return analyses;
  }

  private calculateLayerStats(fileTree: FileNode): {
    filesAdded: number;
    filesModified: number;
    filesRemoved: number;
    sizeAdded: number;
    sizeModified: number;
    sizeRemoved: number;
    wastedSize: number;
    totalSize: number;
  } {
    let filesAdded = 0;
    let filesModified = 0;
    let filesRemoved = 0;
    let sizeAdded = 0;
    let sizeModified = 0;
    let sizeRemoved = 0;
    let wastedSize = 0;
    let totalSize = 0;

    const traverse = (node: FileNode) => {
      if (!node.isDirectory) {
        // Count file sizes
        totalSize += node.size;

        switch (node.changeType) {
          case FileChangeType.Added:
            filesAdded++;
            sizeAdded += node.size;
            break;
          case FileChangeType.Modified:
            filesModified++;
            sizeModified += node.size;
            wastedSize += node.size; // Modified files waste the previous version's space
            break;
          case FileChangeType.Removed:
            filesRemoved++;
            sizeRemoved += node.size;
            wastedSize += node.size; // Removed files are wasted space
            break;
        }
      }

      if (node.children) {
        for (const child of node.children.values()) {
          traverse(child);
        }
      }
    };

    traverse(fileTree);

    return { filesAdded, filesModified, filesRemoved, sizeAdded, sizeModified, sizeRemoved, wastedSize, totalSize };
  }

  private createEmptyRoot(layerIndex: number): FileNode {
    return {
      name: '/',
      path: '/',
      size: 0,
      mode: 'drwxr-xr-x',
      isDirectory: true,
      children: new Map(),
      layerIndex,
      changeType: FileChangeType.Added,
    };
  }
}
