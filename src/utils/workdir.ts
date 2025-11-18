import * as fs from 'fs/promises';
import * as path from 'path';
import * as os from 'os';

export class WorkDirectory {
  private baseDir: string;

  constructor() {
    // Use system temp directory + inspect subdirectory
    this.baseDir = path.join(os.tmpdir(), 'podman-inspect');
  }

  async ensureWorkDir(): Promise<string> {
    try {
      await fs.mkdir(this.baseDir, { recursive: true });
      console.log('Work directory created:', this.baseDir);
      return this.baseDir;
    } catch (error) {
      console.error('Failed to create work directory:', error);
      throw error;
    }
  }

  async getTempFilePath(prefix: string, suffix: string): Promise<string> {
    const workDir = await this.ensureWorkDir();
    const timestamp = Date.now();
    const random = Math.random().toString(36).substring(7);
    return path.join(workDir, `${prefix}-${timestamp}-${random}${suffix}`);
  }

  async cleanupFile(filePath: string): Promise<void> {
    try {
      await fs.unlink(filePath);
      console.log('Cleaned up file:', filePath);
    } catch (error) {
      console.error('Failed to cleanup file:', filePath, error);
    }
  }

  async cleanupOldFiles(maxAgeMs: number = 3600000): Promise<void> {
    try {
      const workDir = await this.ensureWorkDir();
      const files = await fs.readdir(workDir);
      const now = Date.now();

      for (const file of files) {
        const filePath = path.join(workDir, file);
        try {
          const stat = await fs.stat(filePath);
          const age = now - stat.mtimeMs;

          if (age > maxAgeMs) {
            await fs.unlink(filePath);
            console.log('Cleaned up old file:', file);
          }
        } catch (error) {
          console.error('Error checking file:', file, error);
        }
      }
    } catch (error) {
      console.error('Failed to cleanup old files:', error);
    }
  }
}
