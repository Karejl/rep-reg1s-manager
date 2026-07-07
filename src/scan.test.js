const fs = require('fs');
const path = require('path');

// Проверяем scanBaseLogs логикой, аналогичной main.js
function scanBaseLogs(baseDir) {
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
        if (/^\d{14}$/.test(baseName)) {
          const year = baseName.substring(0, 4);
          const month = baseName.substring(4, 6);
          const day = baseName.substring(6, 8);
          const hour = baseName.substring(8, 10);
          const minute = baseName.substring(10, 12);
          period = {
            raw: baseName,
            formatted: `${day}-${month}-${year} ${hour}:${minute}`
          };
        }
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
}

const root = path.join(__dirname, '..');
const baseDir = path.join(root, '09829055-29a4-4772-be77-5e7ccfa7d76d');
const result = scanBaseLogs(baseDir);

console.log('Результат сканирования:');
console.log(result);

if (!result.exists) {
  console.error('Ошибка: папка 1Cv8Log не найдена');
  process.exit(1);
}

if (result.files.length < 4) {
  console.error('Ошибка: ожидалось минимум 4 файла, найдено', result.files.length);
  process.exit(1);
}

const lgd = result.files.find(f => f.name.toLowerCase() === '1cv8.lgd');
if (!lgd) {
  console.error('Ошибка: файл 1Cv8.lgd не найден');
  process.exit(1);
}

const period = result.files.find(f => f.period && f.period.raw === '20210916000000');
if (!period) {
  console.error('Ошибка: период 20210916000000 не найден');
  process.exit(1);
}

console.log('Тест сканирования пройден успешно');
