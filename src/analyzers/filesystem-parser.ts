import { FileNode, FileChangeType } from '../types';

export class FileSystemParser {
  /**
   * Parse tar archive entries and build a file tree
   */
  parseTarEntries(entries: TarEntry[], layerIndex: number): FileNode {
    const root: FileNode = {
      name: '/',
      path: '/',
      size: 0,
      mode: 'drwxr-xr-x',
      isDirectory: true,
      children: new Map(),
      layerIndex,
      changeType: FileChangeType.Added,
    };

    for (const entry of entries) {
      this.addEntryToTree(root, entry, layerIndex);
    }

    return root;
  }

  /**
   * Add a tar entry to the file tree
   */
  private addEntryToTree(root: FileNode, entry: TarEntry, layerIndex: number): void {
    const pathParts = entry.name.split('/').filter(p => p.length > 0);
    let currentNode = root;

    for (let i = 0; i < pathParts.length; i++) {
      const part = pathParts[i];
      const isLast = i === pathParts.length - 1;
      const fullPath = '/' + pathParts.slice(0, i + 1).join('/');

      if (!currentNode.children) {
        currentNode.children = new Map();
      }

      if (isLast) {
        // This is the file/directory from the tar entry
        const node: FileNode = {
          name: part,
          path: fullPath,
          size: entry.size,
          mode: entry.mode,
          isDirectory: entry.type === 'directory',
          children: entry.type === 'directory' ? new Map() : undefined,
          layerIndex,
          changeType: this.determineChangeType(entry),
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

  /**
   * Determine the type of change for a file
   */
  private determineChangeType(entry: TarEntry): FileChangeType {
    // In Docker/OCI layers, whiteout files indicate deletions
    if (entry.name.includes('/.wh.')) {
      return FileChangeType.Removed;
    }
    // For now, we'll mark everything else as added
    // In a full implementation, we'd compare with previous layers
    return FileChangeType.Added;
  }

  /**
   * Merge two file trees, tracking changes
   */
  mergeTrees(baseTree: FileNode, newTree: FileNode): FileNode {
    const merged: FileNode = {
      ...baseTree,
      children: new Map(baseTree.children),
    };

    if (newTree.children) {
      for (const [name, newNode] of newTree.children) {
        if (merged.children!.has(name)) {
          // File exists in both layers - it's modified
          const existingNode = merged.children!.get(name)!;
          if (existingNode.isDirectory && newNode.isDirectory) {
            // Recursively merge directories
            merged.children!.set(name, this.mergeTrees(existingNode, newNode));
          } else {
            // File was modified
            merged.children!.set(name, {
              ...newNode,
              changeType: FileChangeType.Modified,
            });
          }
        } else {
          // New file added in this layer
          merged.children!.set(name, newNode);
        }
      }
    }

    return merged;
  }
}

export interface TarEntry {
  name: string;
  size: number;
  mode: string;
  type: 'file' | 'directory' | 'symlink';
  linkname?: string;
}
