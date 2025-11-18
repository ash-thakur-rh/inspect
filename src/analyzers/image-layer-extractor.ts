import { extract as tarExtract } from 'tar-stream';
import { createReadStream } from 'fs';
import * as fs from 'fs/promises';
import * as path from 'path';
import { FileNode, FileChangeType } from '../types';
import { WorkDirectory } from '../utils/workdir';

interface LayerMetadata {
  layerPath: string;
  layerTarPath: string;
  index: number;
}

/**
 * Extracts and parses individual layers from a saved image
 */
export class ImageLayerExtractor {
  private workDir: WorkDirectory;

  constructor() {
    this.workDir = new WorkDirectory();
  }

  /**
   * Extract all layers from a saved image tar
   * Returns array of file trees, one per layer
   */
  async extractLayers(imageTarPath: string, layerCount: number): Promise<FileNode[]> {
    console.log('Extracting layers from saved image...');

    try {
      // Extract the image tar to get layer tars
      const layerPaths = await this.extractImageTar(imageTarPath, layerCount);
      console.log(`Found ${layerPaths.length} layer tars`);

      // Parse each layer tar
      const layerTrees: FileNode[] = [];
      for (let i = 0; i < layerPaths.length; i++) {
        const layerPath = layerPaths[i];
        console.log(`Parsing layer ${i}: ${layerPath}`);
        const layerTree = await this.parseLayerTar(layerPath, i);
        layerTrees.push(layerTree);

        // Cleanup layer tar after parsing
        await this.workDir.cleanupFile(layerPath);
      }

      // Apply layer diffs to track changes
      const diffedTrees = this.applyLayerDiffs(layerTrees);

      return diffedTrees;
    } catch (error) {
      console.error('Failed to extract layers:', error);
      throw error;
    }
  }

  /**
   * Extract layer tar files from the saved image tar
   */
  private async extractImageTar(imageTarPath: string, expectedLayers: number): Promise<string[]> {
    return new Promise((resolve, reject) => {
      const extract = tarExtract();
      const layerTars: string[] = [];
      let manifestData: any = null;

      extract.on('entry', async (header, stream, next) => {
        try {
          // Look for manifest.json to get layer order
          if (header.name === 'manifest.json' || header.name.endsWith('/manifest.json')) {
            const chunks: Buffer[] = [];
            stream.on('data', (chunk) => chunks.push(chunk));
            stream.on('end', () => {
              try {
                const content = Buffer.concat(chunks).toString('utf8');
                manifestData = JSON.parse(content);
                console.log('Found manifest:', manifestData);
                next();
              } catch (error) {
                console.error('Failed to parse manifest:', error);
                next();
              }
            });
            return;
          }

          // Extract layer.tar files
          if (header.name.endsWith('layer.tar') || header.name.endsWith('.tar')) {
            const layerTarPath = await this.workDir.getTempFilePath(`layer-${layerTars.length}`, '.tar');
            console.log(`Extracting layer tar: ${header.name} -> ${layerTarPath}`);

            const writeStream = (await import('fs')).createWriteStream(layerTarPath);
            stream.pipe(writeStream);

            stream.on('end', () => {
              layerTars.push(layerTarPath);
              next();
            });

            writeStream.on('error', (error) => {
              console.error('Write error:', error);
              next();
            });
          } else {
            // Skip other files
            stream.resume();
            stream.on('end', next);
          }
        } catch (error) {
          console.error('Entry processing error:', error);
          stream.resume();
          stream.on('end', next);
        }
      });

      extract.on('finish', () => {
        console.log(`Extracted ${layerTars.length} layer tars`);

        // Sort layers if we have manifest data
        if (manifestData && manifestData[0] && manifestData[0].Layers) {
          const layerOrder = manifestData[0].Layers;
          console.log('Layer order from manifest:', layerOrder);
          // Layers are already in order from the tar, so we're good
        }

        resolve(layerTars);
      });

      extract.on('error', (error) => {
        console.error('Image tar extraction error:', error);
        reject(error);
      });

      // Stream the image tar file
      const fileStream = createReadStream(imageTarPath);
      fileStream.pipe(extract);

      fileStream.on('error', (error) => {
        console.error('File stream error:', error);
        reject(error);
      });
    });
  }

  /**
   * Parse a single layer tar file
   */
  private async parseLayerTar(layerTarPath: string, layerIndex: number): Promise<FileNode> {
    return new Promise((resolve, reject) => {
      const rootNode: FileNode = this.createEmptyRoot(layerIndex);
      const extract = tarExtract();
      let entryCount = 0;

      extract.on('entry', (header, stream, next) => {
        entryCount++;

        // Skip if entry name is empty or just "."
        if (!header.name || header.name === '.' || header.name === './') {
          stream.resume();
          stream.on('end', next);
          return;
        }

        const entry = {
          name: header.name,
          size: header.size || 0,
          mode: header.mode || 0,
          type: this.mapTarType(header.type || 'file'),
          uid: header.uid || 0,
          gid: header.gid || 0,
          mtime: header.mtime || new Date(),
        };

        // Add to file tree
        this.addEntryToTree(rootNode, entry, layerIndex);

        stream.resume(); // Drain the stream
        stream.on('end', next);
      });

      extract.on('finish', () => {
        console.log(`  Layer ${layerIndex}: Parsed ${entryCount} entries`);
        resolve(rootNode);
      });

      extract.on('error', (error) => {
        console.error(`Layer ${layerIndex} extraction error:`, error);
        reject(error);
      });

      // Stream the layer tar file
      const fileStream = createReadStream(layerTarPath);
      fileStream.pipe(extract);

      fileStream.on('error', (error) => {
        console.error('Layer file stream error:', error);
        reject(error);
      });
    });
  }

  /**
   * Apply layer diffs to mark files as added/modified/removed
   */
  private applyLayerDiffs(layerTrees: FileNode[]): FileNode[] {
    console.log('Applying layer diffs...');

    for (let i = 0; i < layerTrees.length; i++) {
      const currentLayer = layerTrees[i];

      if (i === 0) {
        // First layer - all files are added
        this.markAllAsAdded(currentLayer);
      } else {
        // Compare with previous layer
        const previousLayer = layerTrees[i - 1];
        this.diffLayers(previousLayer, currentLayer, i);
      }
    }

    return layerTrees;
  }

  /**
   * Mark all files in a tree as added
   */
  private markAllAsAdded(node: FileNode): void {
    node.changeType = FileChangeType.Added;
    if (node.children) {
      for (const child of node.children.values()) {
        this.markAllAsAdded(child);
      }
    }
  }

  /**
   * Compare two layers and mark changes
   */
  private diffLayers(previousLayer: FileNode, currentLayer: FileNode, layerIndex: number): void {
    // Build a map of all files in previous layer
    const previousFiles = new Map<string, FileNode>();
    this.collectAllFiles(previousLayer, previousFiles);

    // Check files in current layer
    this.markChanges(currentLayer, previousFiles, layerIndex);
  }

  /**
   * Collect all files from a tree into a map
   */
  private collectAllFiles(node: FileNode, fileMap: Map<string, FileNode>): void {
    if (!node.isDirectory) {
      fileMap.set(node.path, node);
    }
    if (node.children) {
      for (const child of node.children.values()) {
        this.collectAllFiles(child, fileMap);
      }
    }
  }

  /**
   * Mark changes in current layer compared to previous
   */
  private markChanges(node: FileNode, previousFiles: Map<string, FileNode>, layerIndex: number): void {
    if (!node.isDirectory) {
      const previousFile = previousFiles.get(node.path);
      if (!previousFile) {
        // File didn't exist before - added
        node.changeType = FileChangeType.Added;
      } else if (previousFile.size !== node.size || previousFile.mode !== node.mode) {
        // File existed but changed
        node.changeType = FileChangeType.Modified;
      } else {
        // File unchanged
        node.changeType = FileChangeType.Added; // Still mark as added since it's in this layer
      }
    }

    if (node.children) {
      for (const child of node.children.values()) {
        this.markChanges(child, previousFiles, layerIndex);
      }
    }
  }

  private addEntryToTree(root: FileNode, entry: any, layerIndex: number): void {
    // Skip special files and whiteout files
    if (entry.name.includes('.wh.') || entry.name === '.' || entry.name === './') {
      return;
    }

    // Remove leading ./ if present
    let cleanName = entry.name.startsWith('./') ? entry.name.substring(2) : entry.name;

    const parts = cleanName.split('/').filter(p => p.length > 0);
    if (parts.length === 0) return;

    let currentNode = root;

    for (let i = 0; i < parts.length; i++) {
      const part = parts[i];
      const isLast = i === parts.length - 1;
      const fullPath = '/' + parts.slice(0, i + 1).join('/');

      if (!currentNode.children) {
        currentNode.children = new Map();
      }

      if (isLast) {
        // This is the final file/directory from the entry
        const node: FileNode = {
          name: part,
          path: fullPath,
          size: entry.size,
          mode: this.formatMode(entry.mode),
          isDirectory: entry.type === 'directory',
          children: entry.type === 'directory' ? new Map() : undefined,
          layerIndex,
          changeType: FileChangeType.Added,
        };
        currentNode.children.set(part, node);
      } else {
        // Intermediate directory
        if (!currentNode.children.has(part)) {
          const dirNode: FileNode = {
            name: part,
            path: fullPath,
            size: 0,
            mode: 'drwxr-xr-x',
            isDirectory: true,
            children: new Map(),
            layerIndex,
            changeType: FileChangeType.Added,
          };
          currentNode.children.set(part, dirNode);
        }
        currentNode = currentNode.children.get(part)!;
      }
    }
  }

  private mapTarType(type: string): 'file' | 'directory' | 'symlink' | 'link' {
    switch (type) {
      case 'directory':
        return 'directory';
      case 'symlink':
        return 'symlink';
      case 'link':
        return 'link';
      default:
        return 'file';
    }
  }

  private formatMode(mode: number): string {
    const permissions = [
      (mode & 0o400) ? 'r' : '-',
      (mode & 0o200) ? 'w' : '-',
      (mode & 0o100) ? 'x' : '-',
      (mode & 0o040) ? 'r' : '-',
      (mode & 0o020) ? 'w' : '-',
      (mode & 0o010) ? 'x' : '-',
      (mode & 0o004) ? 'r' : '-',
      (mode & 0o002) ? 'w' : '-',
      (mode & 0o001) ? 'x' : '-',
    ];

    // Determine file type prefix
    let prefix = '-';
    if ((mode & 0o170000) === 0o040000) prefix = 'd'; // Directory
    else if ((mode & 0o170000) === 0o120000) prefix = 'l'; // Symlink

    return prefix + permissions.join('');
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
