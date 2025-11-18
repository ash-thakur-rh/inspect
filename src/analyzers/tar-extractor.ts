import * as extensionApi from '@podman-desktop/api';
import { extract as tarExtract } from 'tar-stream';
import { FileNode, FileChangeType } from '../types';
import { WorkDirectory } from '../utils/workdir';
import { PodmanExporter } from './podman-export';
import * as fs from 'fs/promises';
import { createReadStream } from 'fs';

export interface TarEntry {
  name: string;
  size: number;
  mode: number;
  type: 'file' | 'directory' | 'symlink' | 'link';
  linkname?: string;
  uid: number;
  gid: number;
  mtime: Date;
}

export class TarExtractor {
  private workDir: WorkDirectory;
  private podmanExporter: PodmanExporter;

  constructor() {
    this.workDir = new WorkDirectory();
    this.podmanExporter = new PodmanExporter();
  }
  /**
   * Extract container filesystem and build file tree
   */
  async extractContainerFilesystem(
    engineId: string,
    imageId: string,
    layerIndex: number,
  ): Promise<FileNode> {
    console.log(`Extracting filesystem for image ${imageId} on engine ${engineId}`);

    let containerId: string | undefined;

    try {
      // Create a temporary container from the image
      console.log('Creating temporary container...');
      containerId = await this.createTempContainer(engineId, imageId);

      // Export the container filesystem as tar
      console.log('Exporting container filesystem...');
      const tarData = await this.exportContainer(engineId, containerId);

      // Parse the tar stream and build file tree
      console.log('Parsing tar stream...');
      const rootNode = await this.parseTarStream(tarData, layerIndex);

      console.log('File tree built successfully');
      return rootNode;
    } finally {
      // Clean up temporary container
      if (containerId) {
        try {
          console.log('Cleaning up temporary container:', containerId);
          await this.removeContainer(engineId, containerId);
        } catch (error) {
          console.error('Failed to remove temporary container:', error);
        }
      }
    }
  }

  private async createTempContainer(engineId: string, imageId: string): Promise<string> {
    try {
      // Use Podman Desktop API to create a container
      const result = await extensionApi.containerEngine.createContainer(engineId, {
        Image: imageId,
        Cmd: ['/bin/sh'],
        AttachStdin: false,
        AttachStdout: false,
        AttachStderr: false,
        Tty: false,
        OpenStdin: false,
      });

      console.log('Container created:', result.id);
      return result.id;
    } catch (error) {
      throw new Error(`Failed to create container: ${error}`);
    }
  }

  private async exportContainer(engineId: string, containerId: string): Promise<Buffer> {
    try {
      // Use the improved podman exporter
      console.log('Using PodmanExporter to export container...');
      const exportPath = await this.podmanExporter.exportContainerToTar(engineId, containerId);

      // Read the exported tar file
      console.log('Reading exported tar file...');
      const data = await fs.readFile(exportPath);
      console.log('✓ Tar file size:', data.length, 'bytes');

      // Cleanup the temp file
      await this.workDir.cleanupFile(exportPath);

      return data;
    } catch (error: any) {
      console.error('Failed to export container:', error.message);
      throw new Error(`Container export failed: ${error.message}. Try disabling real extraction in layer-analyzer.ts`);
    }
  }

  private async parseTarStream(tarData: Buffer, layerIndex: number): Promise<FileNode> {
    return new Promise((resolve, reject) => {
      const rootNode: FileNode = this.createEmptyRoot(layerIndex);
      const extract = tarExtract();
      let entryCount = 0;

      extract.on('entry', (header, stream, next) => {
        entryCount++;

        const entry: TarEntry = {
          name: header.name,
          size: header.size || 0,
          mode: header.mode || 0,
          type: this.mapTarType(header.type || 'file'),
          linkname: header.linkname || undefined,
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
        console.log(`Parsed ${entryCount} tar entries`);
        resolve(rootNode);
      });

      extract.on('error', (error) => {
        console.error('Tar extraction error:', error);
        reject(error);
      });

      // Write tar data to extract stream
      extract.end(tarData);
    });
  }

  /**
   * Alternative method: Parse tar file from disk (more memory efficient for large images)
   */
  async parseTarFile(tarPath: string, layerIndex: number): Promise<FileNode> {
    return new Promise((resolve, reject) => {
      const rootNode: FileNode = this.createEmptyRoot(layerIndex);
      const extract = tarExtract();
      let entryCount = 0;

      extract.on('entry', (header, stream, next) => {
        entryCount++;

        const entry: TarEntry = {
          name: header.name,
          size: header.size || 0,
          mode: header.mode || 0,
          type: this.mapTarType(header.type || 'file'),
          linkname: header.linkname || undefined,
          uid: header.uid || 0,
          gid: header.gid || 0,
          mtime: header.mtime || new Date(),
        };

        this.addEntryToTree(rootNode, entry, layerIndex);

        stream.resume();
        stream.on('end', next);
      });

      extract.on('finish', () => {
        console.log(`Parsed ${entryCount} tar entries from file`);
        resolve(rootNode);
      });

      extract.on('error', (error) => {
        console.error('Tar file parsing error:', error);
        reject(error);
      });

      // Stream the tar file
      const fileStream = createReadStream(tarPath);
      fileStream.pipe(extract);

      fileStream.on('error', (error) => {
        console.error('File stream error:', error);
        reject(error);
      });
    });
  }

  private addEntryToTree(root: FileNode, entry: TarEntry, layerIndex: number): void {
    // Skip special files and whiteout files for now
    if (entry.name.startsWith('.wh.') || entry.name === '.') {
      return;
    }

    const parts = entry.name.split('/').filter(p => p.length > 0);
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

  private async removeContainer(engineId: string, containerId: string): Promise<void> {
    try {
      await extensionApi.containerEngine.deleteContainer(engineId, containerId);
      console.log('Container removed:', containerId);
    } catch (error) {
      console.error('Failed to remove container:', error);
      throw error;
    }
  }
}
