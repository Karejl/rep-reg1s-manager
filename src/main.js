const { app, BrowserWindow, dialog, ipcMain, shell, Menu } = require('electron');
const fs = require('fs');
const path = require('path');
const { parseClusterFile } = require('./parser');
const { parseIbasesFile } = require('./ibases-parser');

let mainWindow;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1200,
    height: 800,
    icon: path.join(__dirname, '..', 'db-coding.ico'),
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false
    }
  });

  mainWindow.loadFile(path.join(__dirname, 'index.html'));
}

app.whenReady().then(() => {
  Menu.setApplicationMenu(null);
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

ipcMain.handle('select-directory', async () => {
  const result = await dialog.showOpenDialog(mainWindow, {
    properties: ['openDirectory']
  });
  if (result.canceled || result.filePaths.length === 0) {
    return null;
  }
  return result.filePaths[0];
});

ipcMain.handle('parse-cluster', async (event, directory) => {
  const clusterFileName = findClusterFile(directory);
  if (!clusterFileName) {
    return { error: 'Файл @1CV8Clst.lst или 1CV8Clst.lst не найден в указанном каталоге' };
  }
  const clusterPath = path.join(directory, clusterFileName);
  try {
    const bases = parseClusterFile(clusterPath);
    return { fileName: clusterFileName, bases };
  } catch (err) {
    return { error: err.message };
  }
});

ipcMain.handle('scan-directory', async (event, directory) => {
  try {
    const entries = fs.readdirSync(directory, { withFileTypes: true });
    const folders = entries
      .filter(e => e.isDirectory())
      .map(e => {
        const fullPath = path.join(directory, e.name);
        const stat = fs.statSync(fullPath);
        return {
          name: e.name,
          path: fullPath,
          birthtime: stat.birthtime.toISOString(),
          mtime: stat.mtime.toISOString()
        };
      });
    return { folders };
  } catch (err) {
    return { error: err.message };
  }
});

ipcMain.handle('scan-base-logs', async (event, baseDir) => {
  try {
    const logDir = path.join(baseDir, '1Cv8Log');
    if (!fs.existsSync(logDir)) {
      return { exists: false, files: [] };
    }
    const files = fs.readdirSync(logDir)
      .filter(name => {
        const ext = path.extname(name).toLowerCase();
        return ext === '.lgp' || ext === '.lgx' || name.toLowerCase() === '1cv8.lgd';
      })
      .map(name => {
        const fullPath = path.join(logDir, name);
        const stat = fs.statSync(fullPath);
        const ext = path.extname(name).toLowerCase();
        let period = null;
        if (ext === '.lgp' || ext === '.lgx') {
          const baseName = path.basename(name, ext);
          period = parsePeriod(baseName);
        }
        return {
          name,
          path: fullPath,
          size: stat.size,
          mtime: stat.mtime.toISOString(),
          ext,
          period
        };
      });
    return { exists: true, files };
  } catch (err) {
    return { error: err.message };
  }
});

ipcMain.handle('delete-files', async (event, files) => {
  const results = [];
  for (const filePath of files) {
    const ext = path.extname(filePath).toLowerCase();
    if (ext !== '.lgp' && ext !== '.lgx') {
      results.push({ path: filePath, success: false, error: 'Можно удалять только .lgp и .lgx файлы' });
      continue;
    }
    try {
      fs.unlinkSync(filePath);
      results.push({ path: filePath, success: true });
    } catch (err) {
      results.push({ path: filePath, success: false, error: err.message });
    }
  }
  return results;
});

ipcMain.handle('delete-folders', async (event, folders) => {
  const results = [];
  for (const folderPath of folders) {
    try {
      fs.rmSync(folderPath, { recursive: true, force: true });
      results.push({ path: folderPath, success: true });
    } catch (err) {
      results.push({ path: folderPath, success: false, error: err.message });
    }
  }
  return results;
});

ipcMain.handle('get-folder-size', async (event, folderPath) => {
  try {
    const size = getFolderSize(folderPath);
    return { size };
  } catch (err) {
    return { error: err.message };
  }
});

function getFolderSize(dirPath) {
  let totalSize = 0;
  const entries = fs.readdirSync(dirPath, { withFileTypes: true });
  for (const entry of entries) {
    const fullPath = path.join(dirPath, entry.name);
    if (entry.isDirectory()) {
      totalSize += getFolderSize(fullPath);
    } else {
      totalSize += fs.statSync(fullPath).size;
    }
  }
  return totalSize;
}

ipcMain.handle('parse-ibases', async (event, rootDirectory) => {
  const ibasesPath = path.join(rootDirectory, '1CEStart', 'ibases.v8i');
  if (!fs.existsSync(ibasesPath)) {
    return { error: 'Файл 1CEStart\\ibases.v8i не найден в указанном каталоге' };
  }
  try {
    const bases = parseIbasesFile(ibasesPath);
    return { fileName: '1CEStart\\ibases.v8i', bases };
  } catch (err) {
    return { error: err.message };
  }
});

ipcMain.handle('scan-local-folders', async (event, rootDirectory) => {
  try {
    const result = [];
    const subDirs = ['1cv8', '1Cv82'];
    for (const subDir of subDirs) {
      const fullDir = path.join(rootDirectory, subDir);
      if (!fs.existsSync(fullDir)) continue;
      const entries = fs.readdirSync(fullDir, { withFileTypes: true });
      for (const entry of entries) {
        if (!entry.isDirectory()) continue;
        const folderPath = path.join(fullDir, entry.name);
        const stat = fs.statSync(folderPath);
        result.push({
          name: entry.name,
          path: folderPath,
          subDir,
          birthtime: stat.birthtime.toISOString(),
          mtime: stat.mtime.toISOString()
        });
      }
    }
    return { folders: result };
  } catch (err) {
    return { error: err.message };
  }
});

ipcMain.handle('get-folder-info', async (event, folderPath) => {
  try {
    const info = getFolderInfo(folderPath);
    return info;
  } catch (err) {
    return { error: err.message };
  }
});

function getFolderInfo(dirPath) {
  let totalSize = 0;
  let fileCount = 0;
  const entries = fs.readdirSync(dirPath, { withFileTypes: true });
  for (const entry of entries) {
    const fullPath = path.join(dirPath, entry.name);
    if (entry.isDirectory()) {
      const subInfo = getFolderInfo(fullPath);
      totalSize += subInfo.size;
      fileCount += subInfo.fileCount;
    } else {
      totalSize += fs.statSync(fullPath).size;
      fileCount += 1;
    }
  }
  return { size: totalSize, fileCount };
}

ipcMain.handle('open-in-explorer', async (event, folderPath) => {
  try {
    await shell.openPath(folderPath);
    return { success: true };
  } catch (err) {
    return { success: false, error: err.message };
  }
});

ipcMain.handle('get-default-local-dir', async () => {
  return process.env.APPDATA ? path.join(process.env.APPDATA, '1C') : null;
});

function findClusterFile(directory) {
  const candidates = ['@1CV8Clst.lst', '1CV8Clst.lst'];
  for (const name of candidates) {
    if (fs.existsSync(path.join(directory, name))) {
      return name;
    }
  }
  return null;
}

function parsePeriod(baseName) {
  // Формат: 20210916000000 -> 16-09-2021
  if (/^\d{14}$/.test(baseName)) {
    const year = baseName.substring(0, 4);
    const month = baseName.substring(4, 6);
    const day = baseName.substring(6, 8);
    const hour = baseName.substring(8, 10);
    const minute = baseName.substring(10, 12);
    return {
      raw: baseName,
      formatted: `${day}-${month}-${year} ${hour}:${minute}`
    };
  }
  return null;
}
