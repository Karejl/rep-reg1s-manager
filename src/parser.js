const fs = require('fs');
const path = require('path');

const UUID_RE = /^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/;

function parseClusterFile(filePath) {
  const raw = fs.readFileSync(filePath, { encoding: 'utf8' });
  // Удаляем BOM
  const text = raw.replace(/^\uFEFF/, '');
  const lines = text.split(/\r?\n/);
  const bases = [];

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed.startsWith('{')) continue;

    // Убираем начальную скобку и ищем первую запятую
    const firstComma = trimmed.indexOf(',');
    if (firstComma <= 0) continue;

    const id = trimmed.substring(1, firstComma).trim();
    if (!UUID_RE.test(id)) continue;

    // Ищем имя базы - между первой и второй запятой, в кавычках
    const secondPartStart = firstComma + 1;
    const secondComma = findNextFieldEnd(trimmed, secondPartStart);
    if (secondComma < 0) continue;

    let name = trimmed.substring(secondPartStart, secondComma).trim();
    if (name.startsWith('"') && name.endsWith('"')) {
      name = name.slice(1, -1);
    }

    // Ищем строку с параметрами (обычно 9-е поле) - содержит CrSQLDB=...;Ref=...
    // Попробуем найти в текущей строке DBSrvr и Ref
    const dbsrvrMatch = /DBSrvr=([^;]+)/i.exec(trimmed);
    const refMatch = /Ref=([^;]+)/i.exec(trimmed);

    if (!refMatch) continue;

    bases.push({
      id: id.toLowerCase(),
      name,
      server: dbsrvrMatch ? dbsrvrMatch[1] : '',
      ref: refMatch[1]
    });
  }

  return bases;
}

// Находит конец поля, учитывая кавычки. Возвращает индекс запятой, завершающей поле.
function findNextFieldEnd(str, start) {
  let inQuotes = false;
  for (let i = start; i < str.length; i++) {
    const ch = str[i];
    if (ch === '"') {
      inQuotes = !inQuotes;
    } else if (ch === ',' && !inQuotes) {
      return i;
    }
  }
  return -1;
}

module.exports = { parseClusterFile };
