const path = require('path');
const { parseIbasesFile } = require('./ibases-parser');

const testFile = path.join(__dirname, '..', 'ibases.v8i');
const bases = parseIbasesFile(testFile);

console.log('Найдено баз:', bases.length);
console.log('Первые 5 баз:');
bases.slice(0, 5).forEach(b => console.log(b));

// Проверим конкретную базу
const mobile = bases.find(b => b.name === 'Мобильная касса');
if (!mobile) {
  console.error('Ошибка: база Мобильная касса не найдена');
  process.exit(1);
}

if (mobile.id !== 'b92883a5-51fc-422b-bbd8-ef765efc05e3') {
  console.error('Ошибка: неверный ID для Мобильная касса:', mobile.id);
  process.exit(1);
}

if (mobile.path !== 'C:\\Базы\\Мобильная касса') {
  console.error('Ошибка: неверный путь для Мобильная касса:', mobile.path);
  process.exit(1);
}

console.log('Тест ibases.v8i пройден успешно');
