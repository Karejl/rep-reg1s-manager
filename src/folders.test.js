const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');

// Имитируем scan-directory
function scanDirectory(directory) {
  const entries = fs.readdirSync(directory, { withFileTypes: true });
  return entries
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
}

// Имитируем delete-folders
function deleteFolders(folders) {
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
}

const folders = scanDirectory(root);
console.log('Найдено папок:', folders.length);
console.log('Примеры папок:');
folders.slice(0, 3).forEach(f => console.log(f));

const unknown = folders.find(f => f.name === 'unknown-folder-test');
if (!unknown) {
  console.error('Тестовая папка unknown-folder-test не найдена');
  process.exit(1);
}

if (!unknown.birthtime || !unknown.mtime) {
  console.error('Даты не заполнены:', unknown);
  process.exit(1);
}

// Удаляем тестовую папку
const results = deleteFolders([unknown.path]);
if (!results[0].success) {
  console.error('Ошибка удаления папки:', results[0].error);
  process.exit(1);
}

if (fs.existsSync(unknown.path)) {
  console.error('Папка не была удалена');
  process.exit(1);
}

console.log('Тест удаления папок пройден успешно');

// Удаляем остальные тестовые папки
const remaining = folders.filter(f => f.name === 'not-a-guid-folder' || f.name === '09829055-29a4-4772-be77-5e7ccfa7d76d');
if (remaining.length > 0) {
  deleteFolders(remaining.map(f => f.path));
  console.log('Тестовые папки удалены');
}
