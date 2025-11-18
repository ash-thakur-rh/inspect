import * as extensionApi from '@podman-desktop/api';
import { ImageAnalysis, ImageLayer, LayerAnalysis } from '../types';
import { LayerAnalyzer } from './layer-analyzer';
import { EfficiencyCalculator } from './efficiency-calculator';

export class ImageAnalyzer {
  private layerAnalyzer: LayerAnalyzer;
  private efficiencyCalculator: EfficiencyCalculator;

  constructor() {
    this.layerAnalyzer = new LayerAnalyzer();
    this.efficiencyCalculator = new EfficiencyCalculator();
  }

  async analyzeImage(engineId: string, imageId: string): Promise<ImageAnalysis> {
    console.log(`Analyzing image ${imageId} on engine ${engineId}`);

    // Get image details from Podman Desktop API
    const imageInfo = await this.getImageInfo(engineId, imageId);
    console.log('Image info received:', JSON.stringify(imageInfo, null, 2));

    const layers = await this.extractLayers(imageInfo);
    console.log(`Extracted ${layers.length} layers`);

    // Analyze all layers at once (more efficient with podman save)
    console.log('Starting layer analysis...');
    const layerAnalyses = await this.layerAnalyzer.analyzeLayers(engineId, imageId, layers);

    // Calculate efficiency metrics
    const efficiency = this.efficiencyCalculator.calculateEfficiency(layerAnalyses);

    // Count total files
    const fileCount = layerAnalyses.reduce((sum, layer) => {
      return sum + layer.filesAdded + layer.filesModified;
    }, 0);

    return {
      imageId: imageInfo.Id,
      imageName: imageInfo.RepoTags?.[0] || imageId,
      layers: layerAnalyses,
      totalSize: imageInfo.Size || 0,
      wastedSpace: efficiency.wastedSpace,
      efficiencyScore: efficiency.efficiencyScore,
      fileCount,
    };
  }

  private async getImageInfo(engineId: string, imageId: string): Promise<any> {
    try {
      // Use containerEngine API to inspect the image
      const result = await extensionApi.containerEngine.getImageInspect(engineId, imageId);
      return result;
    } catch (error) {
      console.error('Failed to inspect image:', error);
      throw new Error(`Failed to get image info: ${error}`);
    }
  }

  private async extractLayers(imageInfo: any): Promise<ImageLayer[]> {
    const layers: ImageLayer[] = [];

    console.log('Extracting layers from image info...');
    console.log('Has History?', !!imageInfo.History, 'Count:', imageInfo.History?.length);
    console.log('Has RootFS?', !!imageInfo.RootFS, 'Layers:', imageInfo.RootFS?.Layers?.length);
    console.log('Has Config?', !!imageInfo.Config);

    // Extract layer information from image history
    if (imageInfo.History && Array.isArray(imageInfo.History)) {
      console.log('Using History data');
      for (let i = 0; i < imageInfo.History.length; i++) {
        const historyItem = imageInfo.History[i];
        layers.push({
          id: historyItem.Id || `layer-${i}`,
          command: historyItem.CreatedBy || historyItem.created_by || '',
          size: historyItem.Size || 0,
          created: historyItem.Created || historyItem.created || '',
          createdBy: historyItem.CreatedBy || historyItem.created_by || '',
          comment: historyItem.Comment || historyItem.comment,
        });
      }
    }

    // Fallback: use RootFS layers if History is not available
    if (layers.length === 0 && imageInfo.RootFS?.Layers) {
      console.log('Using RootFS.Layers as fallback');
      for (let i = 0; i < imageInfo.RootFS.Layers.length; i++) {
        const layerId = imageInfo.RootFS.Layers[i];
        layers.push({
          id: layerId,
          command: 'Layer ' + (i + 1),
          size: 0,
          created: '',
          createdBy: '',
        });
      }
    }

    // Final fallback: create at least one layer with basic info
    if (layers.length === 0) {
      console.log('No layers found, creating placeholder layer');
      layers.push({
        id: imageInfo.Id || 'unknown',
        command: 'Image layer',
        size: imageInfo.Size || 0,
        created: imageInfo.Created || '',
        createdBy: 'Unknown',
      });
    }

    console.log(`Final layer count: ${layers.length}`);
    return layers;
  }
}
