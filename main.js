const { app, BrowserWindow, ipcMain, dialog } = require('electron');
const { spawn } = require('child_process');
const path = require('path');
const fs = require('fs');

let mainWindow;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 600,
    height: 500,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      nodeIntegration: false,
      contextIsolation: true
    }
  });

  mainWindow.loadFile('index.html');

  // Handle window closed to prevent garbage collection issues
  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

// Function to recursively count files for progress calculation
function countFiles(paths) {
  let count = 0;
  paths.forEach(p => {
    const stats = fs.statSync(p);
    if (stats.isDirectory()) {
      const files = fs.readdirSync(p);
      count += countFiles(files.map(f => path.join(p, f)));
    } else {
      count++;
    }
  });
  return count || 1; // Prevent division by zero
}

ipcMain.handle('select-items', async () => {
  const result = await dialog.showOpenDialog(mainWindow, {
    properties: ['openFile', 'openDirectory', 'multiSelections']
  });

  // result is an object: { canceled: boolean, filePaths: string[] }
  if (result.canceled) return [];
  return result.filePaths; 
});

ipcMain.handle('select-output', async () => {
  const result = await dialog.showSaveDialog(mainWindow, {
    title: 'Save Gzip Archive',
    defaultPath: 'archive.tar.gz'
  });
  return result.filePath;
});

ipcMain.on('run-gzip', (event, { items, output }) => {
  const totalFiles = countFiles(items);
  let processedFiles = 0;

  // Use 'spawn' with the -v flag. On Mac, verbose info sometimes goes to stderr.
  const process = spawn('tar', ['-cvzf', output, ...items]);

  // Function to process output and update progress
  const handleOutput = (data) => {
    const lines = data.toString().split('\n').filter(line => line.trim() !== '');
    processedFiles += lines.length;
    
    // Update Dock and UI progress
    const progress = Math.min(processedFiles / totalFiles, 1);
    mainWindow.setProgressBar(progress);
    event.reply('progress-update', progress);
  };

  // Listen to BOTH stdout and stderr to ensure we catch every file listed
  process.stdout.on('data', handleOutput);
  process.stderr.on('data', handleOutput);

  process.on('close', (code) => {
    mainWindow.setProgressBar(-1); // Clear Dock progress
    event.reply('command-finished', code === 0 ? 'Success!' : `Error code: ${code}`);
  });
});

app.whenReady().then(createWindow);

// macOS behavior: stay open if windows are closed but app is still in Dock
app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

app.on('activate', () => {
  if (mainWindow === null) createWindow();
});

