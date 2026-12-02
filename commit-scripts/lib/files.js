const fs = require('fs');
const path = require('path');

function expandPaths(root, paths) {
  const out = [];
  for (const p of paths) {
    if (!p.endsWith('/')) {
      out.push(p);
      continue;
    }
    const walk = (rel) => {
      const abs = path.join(root, rel);
      if (!fs.existsSync(abs)) return;
      for (const entry of fs.readdirSync(abs, { withFileTypes: true })) {
        const child = `${rel}${entry.name}`;
        if (entry.isDirectory()) walk(`${child}/`);
        else out.push(child);
      }
    };
    walk(p);
  }
  return out;
}

module.exports = { expandPaths };
