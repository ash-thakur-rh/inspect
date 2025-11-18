import { LayerAnalysis, EfficiencyMetrics } from '../types';

export class EfficiencyCalculator {
  /**
   * Calculate efficiency metrics for an image
   */
  calculateEfficiency(layers: LayerAnalysis[]): EfficiencyMetrics {
    let totalSize = 0;
    let wastedSpace = 0;
    let duplicatedFiles = 0;
    let incompleteRemovals = 0;

    // Calculate total size and wasted space from all layers
    for (const layer of layers) {
      totalSize += layer.totalSize;
      wastedSpace += layer.wastedSize;
    }

    // Additional analysis for duplicates and incomplete removals
    const filePathMap = new Map<string, number[]>();

    for (let i = 0; i < layers.length; i++) {
      const layer = layers[i];
      this.collectFilePaths(layer.fileTree, filePathMap, i);
    }

    // Count duplicated files (same path appears in multiple layers)
    for (const [, layerIndices] of filePathMap) {
      if (layerIndices.length > 1) {
        duplicatedFiles++;
      }
    }

    // Calculate efficiency score (0-100, higher is better)
    const efficiencyScore = totalSize > 0 ? Math.max(0, Math.min(100, ((totalSize - wastedSpace) / totalSize) * 100)) : 100;

    return {
      totalSize,
      wastedSpace,
      efficiencyScore,
      duplicatedFiles,
      incompleteRemovals,
    };
  }

  /**
   * Collect all file paths from a file tree
   */
  private collectFilePaths(node: any, pathMap: Map<string, number[]>, layerIndex: number): void {
    if (!node.isDirectory) {
      if (!pathMap.has(node.path)) {
        pathMap.set(node.path, []);
      }
      pathMap.get(node.path)!.push(layerIndex);
    }

    if (node.children) {
      for (const child of node.children.values()) {
        this.collectFilePaths(child, pathMap, layerIndex);
      }
    }
  }

  /**
   * Get recommendations for improving image efficiency
   */
  getRecommendations(metrics: EfficiencyMetrics): string[] {
    const recommendations: string[] = [];

    if (metrics.efficiencyScore < 80) {
      recommendations.push('Image efficiency is below 80%. Consider optimizing your Dockerfile.');
    }

    if (metrics.duplicatedFiles > 10) {
      recommendations.push(
        `Found ${metrics.duplicatedFiles} duplicated files across layers. Consider combining RUN commands to reduce duplication.`,
      );
    }

    if (metrics.wastedSpace > 1024 * 1024 * 100) {
      // 100MB
      const wastedMB = Math.round(metrics.wastedSpace / (1024 * 1024));
      recommendations.push(
        `Detected ${wastedMB}MB of wasted space. Clean up unnecessary files in the same layer where they're created.`,
      );
    }

    if (recommendations.length === 0) {
      recommendations.push('Image is well optimized!');
    }

    return recommendations;
  }
}
