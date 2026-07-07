const fs = require('fs');
const path = require('path');
const { parseIbasesFile } = require('./ibases-parser');

const root = path.join(__dirname, '..');

// parse-ibases
const ibasesPath = path.join(root, '1CEStart', 'ibases.v8i');
if (!fs.existsSync(ibasesPath)) {
  console.error('Файл ibases.v8i не найден');
  process.exit(1);
}
const bases = parseIbasesFile(ibasesPath);
const fileBases = bases.filter(b => b.type === 'file');
const serverBases = bases.filter(b => b.type === 'server');
console.log('Всего баз:', bases.length, 'Файловых:', fileBases.length, 'Серверных:', serverBases.length);

// scan-local-folders
const subDirs = ['1cv8', '1Cv82'];
const folders = [];
for (const subDir of subDirs) {
  const fullDir = path.join(root, subDir);
  if (!fs.existsSync(fullDir)) continue;
  const entries = fs.readdirSync(fullDir, { withFileTypes: true });
  for (const entry of entries) {
    if (!entry.isDirectory()) continue;
    const folderPath = path.join(fullDir, entry.name);
    const stat = fs.statSync(folderPath);
    folders.push({
      name: entry.name,
      path: folderPath,
      subDir,
      birthtime: stat.birthtime.toISOString(),
      mtime: stat.mtime.toISOString()
    });
  }
}
console.log('Папок в 1cv8/1Cv82:', folders.length);

const baseIds = new Set(bases.map(b => b.id.toLowerCase()));
const unknown = folders.filter(f => !baseIds.has(f.name.toLowerCase()));
const found = folders.filter(f => baseIds.has(f.name.toLowerCase()));
console.log('Найдено:', found.length, 'Неизвестных:', unknown.length);

if (found.length === 0) {
  console.error('Ошибка: ожидалось минимум 1 найденная папка');
  process.exit(1);
}

if (unknown.length === 0) {
  console.error('Ошибка: ожидалась минимум 1 неизвестная папка');
  process.exit(1);
}

console.log('Тест локального режима пройден успешно');
