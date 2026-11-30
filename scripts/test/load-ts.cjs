const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');

const cache = new Map();

function loadTs(entry) {
  const filename = path.resolve(entry);
  if (cache.has(filename)) return cache.get(filename).exports;
  const source = fs.readFileSync(filename, 'utf8');
  const output = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2021, esModuleInterop: true },
    fileName: filename,
  }).outputText;
  const module = { exports: {} };
  cache.set(filename, module);
  const localRequire = (request) => {
    if (!request.startsWith('.')) return require(request);
    const base = path.resolve(path.dirname(filename), request);
    const target = [base + '.ts', path.join(base, 'index.ts'), base].find((candidate) => fs.existsSync(candidate) && fs.statSync(candidate).isFile());
    if (!target) throw new Error('Cannot resolve ' + request + ' from ' + filename);
    return loadTs(target);
  };
  const execute = new Function('exports', 'require', 'module', '__filename', '__dirname', output);
  execute(module.exports, localRequire, module, filename, path.dirname(filename));
  return module.exports;
}

module.exports = { loadTs };
