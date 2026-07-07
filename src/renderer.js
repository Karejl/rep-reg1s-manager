const selectDirBtn = document.getElementById('select-dir');
const currentDirEl = document.getElementById('current-dir');
const modeSelect = document.getElementById('mode-select');
const modeHint = document.getElementById('mode-hint');
const basesTitle = document.getElementById('bases-title');
const unknownTitle = document.getElementById('unknown-title');
const unknownSection = document.getElementById('unknown-section');
const unknownList = document.getElementById('unknown-list');
const selectAllUnknown = document.getElementById('select-all-unknown');
const deleteUnknownBtn = document.getElementById('delete-unknown-folders');
const basesList = document.getElementById('bases-list');
const deleteBtn = document.getElementById('delete-selected');
const statusEl = document.getElementById('status');

let currentDirectory = null;
let currentMode = 'cluster';
let selectedFiles = new Set();
let selectedFolders = new Set();
let currentUnknownFolders = [];

modeSelect.addEventListener('change', async () => {
  currentMode = modeSelect.value;
  updateModeHint();
  selectedFiles.clear();
  selectedFolders.clear();
  updateDeleteButton();
  updateDeleteFoldersButton();

  if (currentMode === 'local' && !currentDirectory) {
    const defaultDir = await window.electronAPI.getDefaultLocalDir();
    if (defaultDir) {
      currentDirectory = defaultDir;
      currentDirEl.textContent = defaultDir;
      await loadData(currentDirectory);
      return;
    }
  }

  if (currentDirectory) {
    await loadData(currentDirectory);
  }
});

selectDirBtn.addEventListener('click', async () => {
  const directory = await window.electronAPI.selectDirectory();
  if (!directory) return;

  currentDirectory = directory;
  currentDirEl.textContent = directory;
  selectedFiles.clear();
  selectedFolders.clear();
  updateDeleteButton();
  updateDeleteFoldersButton();
  await loadData(directory);
});

deleteBtn.addEventListener('click', async () => {
  if (selectedFiles.size === 0) return;

  const files = Array.from(selectedFiles);
  const confirmed = confirm(`Удалить ${files.length} файл(ов)?\n${files.map(f => f.split('\\').pop()).join('\n')}`);
  if (!confirmed) return;

  const results = await window.electronAPI.deleteFiles(files);
  const failed = results.filter(r => !r.success);
  const successCount = results.length - failed.length;

  if (failed.length > 0) {
    statusEl.textContent = `Удалено ${successCount}, ошибок ${failed.length}: ${failed[0].error}`;
  } else {
    statusEl.textContent = `Успешно удалено ${successCount} файл(ов)`;
  }

  results.filter(r => r.success).forEach(r => selectedFiles.delete(r.path));
  updateDeleteButton();

  if (currentDirectory) {
    await loadData(currentDirectory);
  }
});

selectAllUnknown.addEventListener('change', () => {
  const checked = selectAllUnknown.checked;
  currentUnknownFolders.forEach(folder => {
    if (checked) {
      selectedFolders.add(folder.path);
    } else {
      selectedFolders.delete(folder.path);
    }
  });
  renderUnknownFolders();
  updateDeleteFoldersButton();
});

deleteUnknownBtn.addEventListener('click', async () => {
  if (selectedFolders.size === 0) return;

  const folders = Array.from(selectedFolders);
  const confirmed = confirm(`Удалить ${folders.length} папку(и)?\n${folders.map(f => f.split('\\').pop()).join('\n')}`);
  if (!confirmed) return;

  const results = await window.electronAPI.deleteFolders(folders);
  const failed = results.filter(r => !r.success);
  const successCount = results.length - failed.length;

  if (failed.length > 0) {
    statusEl.textContent = `Удалено папок ${successCount}, ошибок ${failed.length}: ${failed[0].error}`;
  } else {
    statusEl.textContent = `Успешно удалено ${successCount} папок`;
  }

  results.filter(r => r.success).forEach(r => selectedFolders.delete(r.path));
  selectAllUnknown.checked = false;
  updateDeleteFoldersButton();

  if (currentDirectory) {
    await loadData(currentDirectory);
  }
});

function updateModeHint() {
  if (currentMode === 'cluster') {
    modeHint.innerHTML = 'Выберите каталог, содержащий файл <code>@1CV8Clst.lst</code> или <code>1CV8Clst.lst</code>';
  } else {
    modeHint.innerHTML = 'Выберите корневую папку, содержащую <code>1CEStart\\ibases.v8i</code> и подпапки <code>1cv8</code>, <code>1Cv82</code>';
  }
}

async function loadData(directory) {
  statusEl.textContent = 'Загрузка...';
  basesList.innerHTML = '';
  unknownList.innerHTML = '';
  unknownSection.classList.add('hidden');
  selectAllUnknown.checked = false;
  selectedFolders.clear();
  updateDeleteFoldersButton();

  if (currentMode === 'cluster') {
    await loadClusterData(directory);
  } else {
    await loadLocalData(directory);
  }
}

async function loadClusterData(directory) {
  deleteBtn.hidden = false;
  basesTitle.textContent = 'Базы и журналы регистрации';
  unknownTitle.textContent = 'Папки, отсутствующие в файле кластера';

  const clusterResult = await window.electronAPI.parseCluster(directory);
  if (clusterResult.error) {
    statusEl.textContent = 'Ошибка: ' + clusterResult.error;
    return;
  }

  const bases = clusterResult.bases;
  const scanResult = await window.electronAPI.scanDirectory(directory);
  if (scanResult.error) {
    statusEl.textContent = 'Ошибка сканирования: ' + scanResult.error;
    return;
  }

  const folders = scanResult.folders;
  const baseIds = new Set(bases.map(b => b.id.toLowerCase()));
  currentUnknownFolders = folders.filter(f => !baseIds.has(f.name.toLowerCase()));

  if (currentUnknownFolders.length > 0) {
    unknownSection.classList.remove('hidden');
    renderUnknownFolders();
  }

  for (const base of bases) {
    const folder = folders.find(f => f.name.toLowerCase() === base.id.toLowerCase());
    const baseDir = folder ? folder.path : null;
    const card = createBaseCard(base, baseDir);
    basesList.appendChild(card);
  }

  statusEl.textContent = `Загружено баз: ${bases.length}, неизвестных папок: ${currentUnknownFolders.length}`;
}

async function loadLocalData(rootDirectory) {
  deleteBtn.hidden = true;
  basesTitle.textContent = 'Базы из ibases.v8i';
  unknownTitle.textContent = 'Папки, отсутствующие в ibases.v8i';

  const ibasesResult = await window.electronAPI.parseIbases(rootDirectory);
  if (ibasesResult.error) {
    statusEl.textContent = 'Ошибка: ' + ibasesResult.error;
    return;
  }

  const bases = ibasesResult.bases;
  const scanResult = await window.electronAPI.scanLocalFolders(rootDirectory);
  if (scanResult.error) {
    statusEl.textContent = 'Ошибка сканирования: ' + scanResult.error;
    return;
  }

  const folders = scanResult.folders;
  const baseIds = new Set(bases.map(b => b.id.toLowerCase()));

  // Найденные папки
  const foundBases = bases.map(base => {
    const folder = folders.find(f => f.name.toLowerCase() === base.id.toLowerCase());
    return { base, folder };
  });

  // Неизвестные папки
  currentUnknownFolders = folders.filter(f => !baseIds.has(f.name.toLowerCase()));

  renderLocalBases(foundBases);

  if (currentUnknownFolders.length > 0) {
    unknownSection.classList.remove('hidden');
    renderUnknownFolders();
  }

  const fileFoundCount = foundBases.filter(b => b.base.type === 'file' && b.folder).length;
  const fileTotalCount = foundBases.filter(b => b.base.type === 'file').length;
  statusEl.textContent = `Баз из ibases.v8i: ${bases.length} (файловых ${fileTotalCount}, серверных ${bases.length - fileTotalCount}), найдено папок: ${fileFoundCount}, неизвестных папок: ${currentUnknownFolders.length}`;
}

async function renderLocalBases(foundBases) {
  if (foundBases.length === 0) {
    basesList.innerHTML = '<p class="no-logs">Базы не найдены</p>';
    return;
  }

  const table = document.createElement('table');
  table.className = 'files-table';
  table.innerHTML = `
    <thead>
      <tr>
        <th>Имя базы</th>
        <th>Тип</th>
        <th>ID</th>
        <th>Путь / Сервер</th>
        <th>Папка</th>
        <th>Размер</th>
        <th>Файлов</th>
        <th>Создана</th>
        <th>Изменена</th>
        <th>Действия</th>
      </tr>
    </thead>
  `;
  const tbody = document.createElement('tbody');

  const rows = [];
  for (const { base, folder } of foundBases) {
    const tr = document.createElement('tr');

    const tdName = document.createElement('td');
    tdName.textContent = base.name;

    const tdType = document.createElement('td');
    tdType.textContent = base.type === 'file' ? 'Файловая' : 'Серверная';

    const tdId = document.createElement('td');
    tdId.textContent = base.id;

    const tdPath = document.createElement('td');
    if (base.type === 'file') {
      tdPath.textContent = base.path || '-';
      tdPath.title = base.path || '';
      tdPath.className = 'folder-link';
      if (base.path) {
        tdPath.addEventListener('dblclick', () => openFolder(base.path));
      }
    } else {
      tdPath.textContent = `Srvr=${base.server || '-'}; Ref=${base.ref || '-'}`;
    }

    const tdFolder = document.createElement('td');
    const tdSize = document.createElement('td');
    tdSize.className = 'size';
    const tdFiles = document.createElement('td');
    const tdCreated = document.createElement('td');
    const tdModified = document.createElement('td');

    if (folder) {
      tdFolder.textContent = folder.subDir + '\\' + folder.name;
      tdFolder.title = folder.path;
      tdFolder.className = 'folder-link';
      tdFolder.addEventListener('dblclick', () => openFolder(folder.path));
      tdSize.textContent = 'загрузка...';
      tdCreated.textContent = formatDate(folder.birthtime);
      tdModified.textContent = formatDate(folder.mtime);
      rows.push({ tdSize, tdFiles, folder });
    } else if (base.type === 'server') {
      tdFolder.textContent = 'кэш не найден';
      tdFolder.style.color = '#888';
      tdSize.textContent = '-';
      tdFiles.textContent = '-';
      tdCreated.textContent = '-';
      tdModified.textContent = '-';
    } else {
      tdFolder.textContent = 'не найдена';
      tdFolder.style.color = '#d13438';
      tdSize.textContent = '-';
      tdFiles.textContent = '-';
      tdCreated.textContent = '-';
      tdModified.textContent = '-';
    }

    const tdActions = document.createElement('td');
    if (folder) {
      const clearBtn = document.createElement('button');
      clearBtn.textContent = 'Очистить кэш';
      clearBtn.className = 'small-button';
      clearBtn.addEventListener('click', async () => {
        const confirmed = confirm(`Удалить папку кэша?\n${folder.path}`);
        if (!confirmed) return;
        statusEl.textContent = 'Удаление кэша...';
        const results = await window.electronAPI.deleteFolders([folder.path]);
        const failed = results.filter(r => !r.success);
        if (failed.length > 0) {
          statusEl.textContent = 'Ошибка удаления кэша: ' + failed[0].error;
        } else {
          statusEl.textContent = 'Кэш очищен';
        }
        if (currentDirectory) {
          await loadData(currentDirectory);
        }
      });
      tdActions.appendChild(clearBtn);
    }

    tr.appendChild(tdName);
    tr.appendChild(tdType);
    tr.appendChild(tdId);
    tr.appendChild(tdPath);
    tr.appendChild(tdFolder);
    tr.appendChild(tdSize);
    tr.appendChild(tdFiles);
    tr.appendChild(tdCreated);
    tr.appendChild(tdModified);
    tr.appendChild(tdActions);
    tbody.appendChild(tr);
  }

  table.appendChild(tbody);
  basesList.appendChild(table);

  // Асинхронно загружаем размеры
  await Promise.all(
    rows.map(async ({ tdSize, tdFiles, folder }) => {
      const result = await window.electronAPI.getFolderInfo(folder.path);
      if (result.error) {
        tdSize.textContent = 'ошибка';
        tdFiles.textContent = 'ошибка';
        return;
      }
      tdSize.textContent = formatBytes(result.size);
      tdFiles.textContent = result.fileCount;
    })
  );
}

async function renderUnknownFolders() {
  unknownList.innerHTML = '';

  let totalSize = 0;
  let totalFiles = 0;
  const rows = [];

  for (const folder of currentUnknownFolders) {
    const tr = document.createElement('tr');

    const checkbox = document.createElement('input');
    checkbox.type = 'checkbox';
    checkbox.checked = selectedFolders.has(folder.path);
    checkbox.addEventListener('change', () => {
      if (checkbox.checked) {
        selectedFolders.add(folder.path);
      } else {
        selectedFolders.delete(folder.path);
      }
      selectAllUnknown.checked = selectedFolders.size === currentUnknownFolders.length && currentUnknownFolders.length > 0;
      updateDeleteFoldersButton();
    });

    const tdCheck = document.createElement('td');
    tdCheck.appendChild(checkbox);

    const tdName = document.createElement('td');
    tdName.textContent = folder.name;
    tdName.className = 'folder-link';
    tdName.title = folder.path;
    tdName.addEventListener('dblclick', () => openFolder(folder.path));

    const tdSize = document.createElement('td');
    tdSize.className = 'size';
    tdSize.textContent = 'загрузка...';

    const tdFiles = document.createElement('td');
    tdFiles.textContent = 'загрузка...';

    const tdCreated = document.createElement('td');
    tdCreated.textContent = formatDate(folder.birthtime);

    const tdModified = document.createElement('td');
    tdModified.textContent = formatDate(folder.mtime);

    tr.appendChild(tdCheck);
    tr.appendChild(tdName);
    tr.appendChild(tdSize);
    tr.appendChild(tdFiles);
    tr.appendChild(tdCreated);
    tr.appendChild(tdModified);
    unknownList.appendChild(tr);

    rows.push({ tdSize, tdFiles, folder });
  }

  // Асинхронно загружаем размеры и количество файлов
  const infoResults = await Promise.all(
    rows.map(async ({ folder, tdSize, tdFiles }) => {
      const result = await window.electronAPI.getFolderInfo(folder.path);
      if (result.error) {
        tdSize.textContent = 'ошибка';
        tdFiles.textContent = 'ошибка';
        return { size: 0, fileCount: 0 };
      }
      tdSize.textContent = formatBytes(result.size);
      tdFiles.textContent = result.fileCount;
      return { size: result.size, fileCount: result.fileCount };
    })
  );

  totalSize = infoResults.reduce((sum, info) => sum + info.size, 0);
  totalFiles = infoResults.reduce((sum, info) => sum + info.fileCount, 0);

  // Итоговая строка
  if (rows.length > 0) {
    const totalRow = document.createElement('tr');
    totalRow.className = 'unknown-total';
    totalRow.innerHTML = `
      <td></td>
      <td><strong>Итого (${rows.length})</strong></td>
      <td class="size"><strong>${formatBytes(totalSize)}</strong></td>
      <td><strong>${totalFiles}</strong></td>
      <td></td>
      <td></td>
    `;
    unknownList.appendChild(totalRow);
  }
}

function createBaseCard(base, baseDir) {
  const card = document.createElement('div');
  card.className = 'base-card';
  if (baseDir) {
    card.title = 'Двойной клик открывает папку в проводнике';
  }

  const header = document.createElement('div');
  header.className = 'base-header';

  const titleBlock = document.createElement('div');
  titleBlock.className = 'base-title';
  const h3 = document.createElement('h3');
  h3.textContent = base.name || base.ref;
  const meta = document.createElement('div');
  meta.className = 'base-meta';
  meta.textContent = `ID: ${base.id} | Сервер: ${base.server || '-'} | Ref: ${base.ref}`;
  const stats = document.createElement('div');
  stats.className = 'base-stats';
  stats.textContent = 'Загрузка статистики...';
  titleBlock.appendChild(h3);
  titleBlock.appendChild(meta);
  titleBlock.appendChild(stats);

  if (baseDir) {
    loadFolderSize(meta, baseDir);
  }

  const toggle = document.createElement('span');
  toggle.className = 'toggle-icon';
  toggle.textContent = '▶';

  header.appendChild(titleBlock);
  header.appendChild(toggle);
  card.appendChild(header);

  const content = document.createElement('div');
  content.className = 'base-content';

  if (!baseDir) {
    const noDir = document.createElement('p');
    noDir.className = 'no-logs';
    noDir.textContent = 'Папка базы не найдена в указанном каталоге';
    content.appendChild(noDir);
  } else {
    const loading = document.createElement('p');
    loading.className = 'no-logs';
    loading.textContent = 'Загрузка журналов...';
    content.appendChild(loading);

    loadBaseLogs(content, baseDir, stats);
  }

  card.appendChild(content);

  header.addEventListener('click', () => {
    card.classList.toggle('open');
    toggle.textContent = card.classList.contains('open') ? '▼' : '▶';
  });

  if (baseDir) {
    header.addEventListener('dblclick', (e) => {
      e.stopPropagation();
      openFolder(baseDir);
    });
  }

  return card;
}

async function openFolder(folderPath) {
  if (!folderPath) return;
  const result = await window.electronAPI.openInExplorer(folderPath);
  if (!result.success) {
    statusEl.textContent = 'Ошибка открытия папки: ' + result.error;
  }
}

async function loadFolderSize(metaEl, baseDir) {
  const result = await window.electronAPI.getFolderSize(baseDir);
  const baseText = metaEl.textContent;
  if (result.error) {
    metaEl.textContent = baseText + ` | Размер папки: ошибка`;
    return;
  }
  metaEl.textContent = baseText + ` | Размер папки: ${formatBytes(result.size)}`;
}

async function loadBaseLogs(content, baseDir, statsEl) {
  const result = await window.electronAPI.scanBaseLogs(baseDir);
  content.innerHTML = '';

  if (result.error) {
    const err = document.createElement('p');
    err.className = 'no-logs';
    err.textContent = 'Ошибка: ' + result.error;
    content.appendChild(err);
    if (statsEl) statsEl.textContent = 'Ошибка загрузки';
    return;
  }

  if (!result.exists || result.files.length === 0) {
    const noLogs = document.createElement('p');
    noLogs.className = 'no-logs';
    noLogs.textContent = 'Журналы регистрации не найдены';
    content.appendChild(noLogs);
    if (statsEl) statsEl.textContent = 'Нет файлов';
    return;
  }

  const lgdFile = result.files.find(f => f.name.toLowerCase() === '1cv8.lgd');
  const periodFiles = result.files.filter(f => f.ext === '.lgp' || f.ext === '.lgx');

  if (statsEl) {
    statsEl.textContent = buildStatsText(periodFiles, lgdFile);
  }

  if (lgdFile) {
    const lgdInfo = document.createElement('div');
    lgdInfo.className = 'lgd-info';
    lgdInfo.innerHTML = `<strong>1Cv8.lgd:</strong> ${formatBytes(lgdFile.size)} | изменён: ${formatDate(lgdFile.mtime)} | <code>${lgdFile.path}</code>`;
    content.appendChild(lgdInfo);
  }

  if (periodFiles.length === 0) {
    const noPeriods = document.createElement('p');
    noPeriods.className = 'no-logs';
    noPeriods.textContent = 'Файлы периодов (.lgp/.lgx) не найдены';
    content.appendChild(noPeriods);
    return;
  }

  // Группируем по периоду
  const periods = {};
  periodFiles.forEach(file => {
    const key = file.period ? file.period.raw : file.name;
    if (!periods[key]) {
      periods[key] = {
        raw: key,
        period: file.period,
        files: []
      };
    }
    periods[key].files.push(file);
  });

  const table = document.createElement('table');
  table.className = 'files-table';
  const thead = document.createElement('thead');
  thead.innerHTML = `
    <tr>
      <th class="select-period"><input type="checkbox" class="select-all-period"></th>
      <th>Период</th>
      <th>Файлы</th>
      <th>Общий размер</th>
      <th>Изменены</th>
    </tr>
  `;
  table.appendChild(thead);

  const tbody = document.createElement('tbody');
  const sortedKeys = Object.keys(periods).sort();
  const rowByPeriod = {};

  sortedKeys.forEach(key => {
    const period = periods[key];
    const totalSize = period.files.reduce((sum, f) => sum + f.size, 0);
    const mtimes = period.files.map(f => new Date(f.mtime));
    const maxMtime = new Date(Math.max(...mtimes));

    const tr = document.createElement('tr');

    const periodFilesPaths = period.files.map(f => f.path);
    const checkbox = document.createElement('input');
    checkbox.type = 'checkbox';
    checkbox.className = 'period-checkbox';
    checkbox.checked = periodFilesPaths.every(p => selectedFiles.has(p));
    checkbox.addEventListener('change', () => {
      if (checkbox.checked) {
        periodFilesPaths.forEach(p => selectedFiles.add(p));
      } else {
        periodFilesPaths.forEach(p => selectedFiles.delete(p));
      }
      updateDeleteButton();
      updateSelectAllState();
    });

    const tdCheck = document.createElement('td');
    tdCheck.className = 'select-period';
    tdCheck.appendChild(checkbox);

    const tdPeriod = document.createElement('td');
    if (period.period) {
      tdPeriod.textContent = period.period.formatted;
      tdPeriod.title = `Исходное имя: ${period.period.raw}`;
    } else {
      tdPeriod.textContent = period.raw;
    }

    const tdFiles = document.createElement('td');
    const fileNames = period.files.map(f => `${f.name} (${formatBytes(f.size)})`).join(', ');
    tdFiles.textContent = fileNames;

    const tdSize = document.createElement('td');
    tdSize.className = 'size';
    tdSize.textContent = formatBytes(totalSize);

    const tdMtime = document.createElement('td');
    tdMtime.textContent = formatDate(maxMtime.toISOString());

    tr.appendChild(tdCheck);
    tr.appendChild(tdPeriod);
    tr.appendChild(tdFiles);
    tr.appendChild(tdSize);
    tr.appendChild(tdMtime);
    tbody.appendChild(tr);

    rowByPeriod[key] = { checkbox, periodFilesPaths };
  });

  table.appendChild(tbody);
  content.appendChild(table);

  // Обработчик "выделить все"
  const selectAll = thead.querySelector('.select-all-period');
  selectAll.addEventListener('change', () => {
    const checked = selectAll.checked;
    sortedKeys.forEach(key => {
      const row = rowByPeriod[key];
      row.checkbox.checked = checked;
      if (checked) {
        row.periodFilesPaths.forEach(p => selectedFiles.add(p));
      } else {
        row.periodFilesPaths.forEach(p => selectedFiles.delete(p));
      }
    });
    updateDeleteButton();
  });
}

function updateSelectAllState() {
  updateDeleteButton();
}

function updateDeleteButton() {
  deleteBtn.disabled = selectedFiles.size === 0;
  deleteBtn.textContent = `Удалить выделенные файлы (${selectedFiles.size})`;
}

function updateDeleteFoldersButton() {
  deleteUnknownBtn.disabled = selectedFolders.size === 0;
  deleteUnknownBtn.textContent = `Удалить выделенные папки (${selectedFolders.size})`;
}

function formatBytes(bytes) {
  if (bytes === 0) return '0 Б';
  const k = 1024;
  const sizes = ['Б', 'КБ', 'МБ', 'ГБ', 'ТБ'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
}

function formatDate(isoString) {
  const date = new Date(isoString);
  return date.toLocaleString('ru-RU');
}

function buildStatsText(periodFiles, lgdFile) {
  const parts = [];
  if (lgdFile) {
    parts.push(`1Cv8.lgd: ${formatBytes(lgdFile.size)}`);
  }

  if (periodFiles.length === 0) {
    if (!lgdFile) return 'Нет файлов';
    return parts.join(' | ');
  }

  const sortedPeriods = periodFiles
    .filter(f => f.period)
    .map(f => f.period.raw)
    .sort();

  const count = periodFiles.length;
  parts.push(`${count} файл(ов)`);

  if (sortedPeriods.length > 0) {
    const first = formatPeriodShort(sortedPeriods[0]);
    const last = formatPeriodShort(sortedPeriods[sortedPeriods.length - 1]);
    if (first === last) {
      parts.push(`период: ${first}`);
    } else {
      parts.push(`периоды: ${first} — ${last}`);
    }
  }

  return parts.join(' | ');
}

function formatPeriodShort(raw) {
  const year = raw.substring(0, 4);
  const month = raw.substring(4, 6);
  const day = raw.substring(6, 8);
  return `${day}-${month}-${year}`;
}

function pathJoin(dir, name) {
  return dir + (dir.endsWith('\\') ? '' : '\\') + name;
}

updateModeHint();
