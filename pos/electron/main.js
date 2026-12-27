import { app, BrowserWindow, Menu, dialog, shell, ipcMain } from 'electron';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const isDev = process.env.NODE_ENV === 'development';

let mainWindow = null;
let serverHandle = null;
const APP_PORT = Number(process.env.ELYTEPOS_PORT || 37891);

const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
  });

  app.whenReady().then(start).catch(error => {
    console.error('[ElytePOS] Failed to start:', error);
    dialog.showErrorBox('ElytePOS failed to start', String(error?.stack || error?.message || error));
    app.quit();
  });
}

async function start() {
  let url;

  if (isDev) {
    url = process.env.ELYTEPOS_DEV_URL || 'http://127.0.0.1:5173';
  } else {
    const dataDir = path.join(app.getPath('userData'), 'data');
    process.env.ELYTEPOS_DATA_DIR = dataDir;
    process.env.ELYTEPOS_JWT_SECRET = process.env.ELYTEPOS_JWT_SECRET || 'elytepos-desktop-secret-change-me';

    const { startServer } = await import('../server/src/index.js');
    serverHandle = await startServer({ port: APP_PORT, host: '127.0.0.1' });
    url = `http://127.0.0.1:${serverHandle.port}`;
  }

  mainWindow = new BrowserWindow({
    width: 1500,
    height: 940,
    minWidth: 1024,
    minHeight: 680,
    title: 'ElytePOS',
    backgroundColor: '#0f172a',
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
      spellcheck: false
    }
  });

  mainWindow.once('ready-to-show', () => {
    mainWindow?.show();
    mainWindow?.maximize();
  });

  mainWindow.webContents.setWindowOpenHandler(({ url: target }) => {
    shell.openExternal(target);
    return { action: 'deny' };
  });

  mainWindow.on('closed', () => { mainWindow = null; });
  buildMenu();

  await mainWindow.loadURL(url);
  if (isDev) mainWindow.webContents.openDevTools({ mode: 'detach' });
}

function buildMenu() {
  const template = [
    {
      label: 'File',
      submenu: [
        { label: 'Print current page', accelerator: 'CmdOrCtrl+P', click: () => mainWindow?.webContents.print({ printBackground: true }) },
        { type: 'separator' },
        { label: 'Exit', accelerator: 'Alt+F4', click: () => app.quit() }
      ]
    },
    {
      label: 'View',
      submenu: [
        { role: 'reload', label: 'Reload' },
        { role: 'forceReload', label: 'Force reload' },
        { type: 'separator' },
        { role: 'zoomIn', label: 'Zoom in' },
        { role: 'zoomOut', label: 'Zoom out' },
        { role: 'resetZoom', label: 'Actual size' },
        ...(isDev ? [{ type: 'separator' }, { role: 'toggleDevTools', label: 'Toggle developer tools' }] : [])
      ]
    },
    {
      label: 'Help',
      submenu: [
        {
          label: 'About ElytePOS',
          click: () => dialog.showMessageBox(mainWindow, {
            type: 'info',
            title: 'About ElytePOS',
            message: `ElytePOS v${app.getVersion()}`,
            detail: 'Complete point-of-sale for Kenyan bars.\n\nDeveloped by Elytesol Tech.'
          })
        }
      ]
    }
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

ipcMain.handle('app:info', () => ({
  name: 'ElytePOS',
  version: app.getVersion(),
  dataPath: path.join(app.getPath('userData'), 'data'),
  isDev
}));

ipcMain.handle('app:print', () => {
  mainWindow?.webContents.print({ printBackground: true });
});

ipcMain.handle('app:save-pdf', async (_event, html, defaultName = 'shift-report.pdf') => {
  let win = null;
  try {
    win = new BrowserWindow({ show: false, webPreferences: { sandbox: true, contextIsolation: true } });
    await win.loadURL('data:text/html;charset=utf-8,' + encodeURIComponent(String(html || '')));
    const pdf = await win.webContents.printToPDF({ printBackground: true, pageSize: 'A4', margins: { top: 0.4, bottom: 0.4, left: 0.4, right: 0.4 } });
    const result = await dialog.showSaveDialog(mainWindow, {
      title: 'Save shift report PDF',
      defaultPath: path.join(app.getPath('documents'), defaultName),
      filters: [{ name: 'PDF', extensions: ['pdf'] }]
    });
    if (result.canceled || !result.filePath) return { cancelled: true };
    fs.writeFileSync(result.filePath, pdf);
    return { path: result.filePath };
  } catch (error) {
    return { error: error.message };
  } finally {
    if (win) win.destroy();
  }
});

app.on('before-quit', () => {
  if (serverHandle?.server) {
    try { serverHandle.server.close(); } catch { /* ignore */ }
  }
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) start().catch(console.error);
});
