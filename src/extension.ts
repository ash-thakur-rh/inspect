import * as extensionApi from '@podman-desktop/api';
import { ImageAnalyzer } from './analyzers/image-analyzer';
import { InspectPanel } from './ui/inspect-panel';

let inspectPanel: InspectPanel | undefined;

export async function activate(extensionContext: extensionApi.ExtensionContext): Promise<void> {
  console.log('===================================');
  console.log('INSPECT EXTENSION ACTIVATING...');
  console.log('Extension Context:', extensionContext);
  console.log('===================================');

  const imageAnalyzer = new ImageAnalyzer();

  // Register the analyze image command
  const analyzeCommand = extensionApi.commands.registerCommand('inspect.analyzeImage', async (image: any) => {
    try {
      console.log('=== INSPECT COMMAND TRIGGERED ===');
      console.log('Image object received:', JSON.stringify(image, null, 2));
      console.log('Engine ID:', image.engineId);
      console.log('Image ID:', image.id);
      console.log('Image Name:', image.name);

      // Show progress notification
      await extensionApi.window.withProgress(
        { location: extensionApi.ProgressLocation.TASK_WIDGET, title: `Analyzing image ${image.name || image.id}` },
        async () => {
          console.log('Starting image analysis...');

          // Analyze the image
          const analysis = await imageAnalyzer.analyzeImage(image.engineId, image.id);

          console.log('Analysis complete. Results:', {
            imageName: analysis.imageName,
            layerCount: analysis.layers.length,
            totalSize: analysis.totalSize,
            efficiencyScore: analysis.efficiencyScore
          });

          // Create or update the inspect panel
          if (!inspectPanel) {
            console.log('Creating new InspectPanel');
            inspectPanel = new InspectPanel(extensionContext);
          }

          // Show the analysis results
          console.log('Showing analysis in panel...');
          inspectPanel.showAnalysis(analysis);
          console.log('Panel should now be visible');
        },
      );
    } catch (error) {
      console.error('=== ERROR IN INSPECT COMMAND ===');
      console.error('Error details:', error);
      console.error('Stack trace:', (error as Error).stack);
      await extensionApi.window.showErrorMessage(`Failed to analyze image: ${error}`);
    }
  });

  extensionContext.subscriptions.push(analyzeCommand);

  // Register webview provider for the inspect panel
  if (inspectPanel) {
    extensionContext.subscriptions.push(inspectPanel);
  }

  console.log('===================================');
  console.log('INSPECT EXTENSION ACTIVATED SUCCESSFULLY!');
  console.log('Command registered: inspect.analyzeImage');
  console.log('===================================');
}

export async function deactivate(): Promise<void> {
  console.log('Inspect extension is now deactivated');

  if (inspectPanel) {
    inspectPanel.dispose();
  }

  // Cleanup old temporary files
  try {
    const { WorkDirectory } = await import('./utils/workdir');
    const workDir = new WorkDirectory();
    await workDir.cleanupOldFiles(0); // Clean all files on deactivation
    console.log('Temporary files cleaned up');
  } catch (error) {
    console.error('Failed to cleanup temporary files:', error);
  }
}
