import * as extensionApi from '@podman-desktop/api';
import { WorkDirectory } from '../utils/workdir';
import * as fs from 'fs/promises';
import { createWriteStream } from 'fs';

/**
 * Export container filesystem using Podman Desktop API
 * This uses the internal API instead of shelling out to CLI
 */
export class PodmanExporter {
  private workDir: WorkDirectory;

  constructor() {
    this.workDir = new WorkDirectory();
  }

  /**
   * Export a container's filesystem to a tar file
   * Uses Podman Desktop's process execution API
   */
  async exportContainerToTar(engineId: string, containerId: string): Promise<string> {
    const exportPath = await this.workDir.getTempFilePath('export', '.tar');
    console.log('Exporting container to:', exportPath);

    try {
      // Try to use Podman Desktop's exec API if available
      const result = await this.tryPodmanDesktopExec(engineId, containerId, exportPath);
      if (result) {
        return exportPath;
      }

      // Fallback: Try to find podman in common locations
      const podmanPath = await this.findPodmanExecutable();
      if (podmanPath) {
        await this.exportWithPodmanPath(podmanPath, containerId, exportPath);
        return exportPath;
      }

      throw new Error('Could not find podman executable or use Podman Desktop API');
    } catch (error) {
      // Cleanup on error
      await this.workDir.cleanupFile(exportPath);
      throw error;
    }
  }

  /**
   * Try to use Podman Desktop's internal exec API
   */
  private async tryPodmanDesktopExec(
    engineId: string,
    containerId: string,
    exportPath: string,
  ): Promise<boolean> {
    try {
      // Check if there's an internal exec method
      const containerEngine = extensionApi.containerEngine as any;

      // Try to get the provider connection
      const providers = await extensionApi.provider.getContainerConnections();
      console.log('Found providers:', providers.length);

      for (const provider of providers) {
        console.log('Provider:', provider.connection.name, 'Type:', provider.connection.type);
      }

      // For now, return false as we need to implement actual API usage
      // This is a placeholder for future API integration
      return false;
    } catch (error) {
      console.log('Podman Desktop exec API not available:', error);
      return false;
    }
  }

  /**
   * Find podman executable in common locations
   */
  private async findPodmanExecutable(): Promise<string | null> {
    const { exec } = await import('child_process');
    const { promisify } = await import('util');
    const execAsync = promisify(exec);

    // Common podman locations
    const locations = [
      '/usr/local/bin/podman',
      '/opt/homebrew/bin/podman',
      '/usr/bin/podman',
      '/opt/podman/bin/podman',
      'podman', // Try PATH
    ];

    for (const location of locations) {
      try {
        const { stdout } = await execAsync(`${location} --version`);
        if (stdout.includes('podman')) {
          console.log('Found podman at:', location);
          return location;
        }
      } catch {
        // Continue to next location
      }
    }

    // Try 'which podman' on Unix systems
    try {
      const { stdout } = await execAsync('which podman');
      const path = stdout.trim();
      if (path) {
        console.log('Found podman via which:', path);
        return path;
      }
    } catch {
      // Not found
    }

    return null;
  }

  /**
   * Export using full path to podman
   */
  private async exportWithPodmanPath(podmanPath: string, containerId: string, exportPath: string): Promise<void> {
    const { exec } = await import('child_process');
    const { promisify } = await import('util');
    const execAsync = promisify(exec);

    const command = `"${podmanPath}" export ${containerId} -o "${exportPath}"`;
    console.log('Executing:', command);

    try {
      const { stdout, stderr } = await execAsync(command, {
        maxBuffer: 1024 * 1024 * 100,
        env: { ...process.env, PATH: '/usr/local/bin:/opt/homebrew/bin:/usr/bin:/bin' },
      });

      if (stderr && !stderr.includes('Getting image')) {
        console.warn('Export stderr:', stderr);
      }
      if (stdout) {
        console.log('Export stdout:', stdout);
      }

      // Verify the file was created
      const stat = await fs.stat(exportPath);
      console.log('✓ Export successful, file size:', stat.size, 'bytes');
    } catch (error: any) {
      console.error('Export failed:', error.message);
      throw new Error(`Failed to export container: ${error.message}`);
    }
  }

  /**
   * Stream export directly (alternative approach - doesn't require temp files)
   */
  async streamExport(engineId: string, containerId: string): Promise<NodeJS.ReadableStream> {
    const { spawn } = await import('child_process');

    const podmanPath = await this.findPodmanExecutable();
    if (!podmanPath) {
      throw new Error('Podman executable not found');
    }

    // Use spawn to stream the output
    const child = spawn(podmanPath, ['export', containerId], {
      env: { ...process.env, PATH: '/usr/local/bin:/opt/homebrew/bin:/usr/bin:/bin' },
    });

    if (!child.stdout) {
      throw new Error('Failed to create export stream');
    }

    return child.stdout;
  }

  /**
   * Export entire image with all layers using 'podman save'
   * Returns path to the saved tar file containing all layer tars
   */
  async exportImageWithLayers(engineId: string, imageId: string): Promise<string> {
    const exportPath = await this.workDir.getTempFilePath('image-save', '.tar');
    console.log('Exporting image with layers to:', exportPath);

    try {
      const podmanPath = await this.findPodmanExecutable();
      if (!podmanPath) {
        throw new Error('Could not find podman executable');
      }

      await this.saveImageWithPodmanPath(podmanPath, imageId, exportPath);
      return exportPath;
    } catch (error) {
      // Cleanup on error
      await this.workDir.cleanupFile(exportPath);
      throw error;
    }
  }

  /**
   * Save image using full path to podman
   */
  private async saveImageWithPodmanPath(podmanPath: string, imageId: string, exportPath: string): Promise<void> {
    const { exec } = await import('child_process');
    const { promisify } = await import('util');
    const execAsync = promisify(exec);

    const command = `"${podmanPath}" save "${imageId}" -o "${exportPath}"`;
    console.log('Executing:', command);

    try {
      const { stdout, stderr } = await execAsync(command, {
        maxBuffer: 1024 * 1024 * 500, // 500MB buffer for large images
        env: { ...process.env, PATH: '/usr/local/bin:/opt/homebrew/bin:/usr/bin:/bin' },
      });

      if (stderr && !stderr.includes('Getting image')) {
        console.warn('Save stderr:', stderr);
      }
      if (stdout) {
        console.log('Save stdout:', stdout);
      }

      // Verify the file was created
      const stat = await fs.stat(exportPath);
      console.log('✓ Image save successful, file size:', stat.size, 'bytes');
    } catch (error: any) {
      console.error('Image save failed:', error.message);
      throw new Error(`Failed to save image: ${error.message}`);
    }
  }
}
