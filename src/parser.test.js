const path = require('path');
const { parseClusterFile } = require('./parser');

const testFile = path.join(__dirname, '..', '1CV8Clst.lst');
const bases = parseClusterFile(testFile);

console.log('Найдено баз:', bases.length);
console.log('Первые 3 базы:');
bases.slice(0, 3).forEach(b => console.log(b));

// Проверяем конкретную базу
const usoLrs = bases.find(b => b.ref === 'uso_lrs');
if (!usoLrs) {
  console.error('Ошибка: база uso_lrs не найдена');
  process.exit(1);
}

if (usoLrs.id !== '09829055-29a4-4772-be77-5e7ccfa7d76d') {
  console.error('Ошибка: неверный ID для uso_lrs:', usoLrs.id);
  process.exit(1);
}

if (usoLrs.server.toLowerCase() !== 'orange') {
  console.error('Ошибка: неверный сервер для uso_lrs:', usoLrs.server);
  process.exit(1);
}

console.log('Тест пройден успешно');
