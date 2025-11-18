export interface ImageLayer {
  id: string;
  command: string;
  size: number;
  created: string;
  createdBy: string;
  comment?: string;
}

export interface FileNode {
  name: string;
  path: string;
  size: number;
  mode: string;
  isDirectory: boolean;
  children?: Map<string, FileNode>;
  layerIndex: number;
  changeType: FileChangeType;
}

export enum FileChangeType {
  Added = 'added',
  Modified = 'modified',
  Removed = 'removed',
  Unchanged = 'unchanged',
}

export interface LayerAnalysis {
  layer: ImageLayer;
  index: number;
  filesAdded: number;
  filesModified: number;
  filesRemoved: number;
  sizeAdded: number;
  sizeModified: number;
  sizeRemoved: number;
  totalSize: number;
  wastedSize: number;
  fileTree: FileNode;
}

export interface ImageAnalysis {
  imageId: string;
  imageName: string;
  layers: LayerAnalysis[];
  totalSize: number;
  wastedSpace: number;
  efficiencyScore: number;
  fileCount: number;
}

export interface EfficiencyMetrics {
  totalSize: number;
  wastedSpace: number;
  efficiencyScore: number;
  duplicatedFiles: number;
  incompleteRemovals: number;
}
