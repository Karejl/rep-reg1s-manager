const fs = require('fs');

const UUID_RE = /^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/;

function parseIbasesFile(filePath) {
  const raw = fs.readFileSync(filePath, { encoding: 'utf8' });
  const text = raw.replace(/^\uFEFF/, '');
  const lines = text.split(/\r?\n/);
  const bases = [];
  let current = null;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line) continue;

    if (line.startsWith('[') && line.endsWith(']')) {
      if (current && current.id && UUID_RE.test(current.id) && current.connect) {
        bases.push(current);
      }
      current = {
        name: line.slice(1, -1),
        id: '',
        connect: '',
        server: '',
        ref: '',
        path: ''
      };
      continue;
    }

    if (!current) continue;

    const eqIndex = line.indexOf('=');
    if (eqIndex < 0) continue;

    const key = line.substring(0, eqIndex).trim();
    const value = line.substring(eqIndex + 1).trim();

    if (key === 'ID') {
      current.id = value.toLowerCase();
    } else     if (key === 'Connect') {
      current.connect = value;
      // Connect=File="C:\Базы\Мобильная касса";
      const fileMatch = /File="([^"]+)"/i.exec(value);
      if (fileMatch) {
        current.path = fileMatch[1];
        current.type = 'file';
      }
      // Connect=Srvr="brown";Ref="nk_uso_test";
      const srvrMatch = /Srvr="([^"]+)"/i.exec(value);
      const refMatch = /Ref="([^"]+)"/i.exec(value);
      if (srvrMatch) {
        current.server = srvrMatch[1];
        current.type = 'server';
      }
      if (refMatch) current.ref = refMatch[1];
    }
  }

  if (current && current.id && UUID_RE.test(current.id) && current.connect) {
    bases.push(current);
  }

  return bases;
}

module.exports = { parseIbasesFile };
