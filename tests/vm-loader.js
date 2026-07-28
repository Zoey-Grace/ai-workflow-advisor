/**
 * VM loader for browser-style scripts in Node tests.
 * Top-level const exports are returned onto the sandbox context.
 */

const fs = require("fs");
const path = require("path");
const vm = require("vm");

function createMemoryStorage() {
  const store = new Map();

  return {
    getItem(key) {
      return store.has(key) ? store.get(key) : null;
    },
    setItem(key, value) {
      store.set(key, String(value));
    },
    removeItem(key) {
      store.delete(key);
    },
  };
}

function loadScript(context, absolutePath) {
  const source = fs.readFileSync(absolutePath, "utf8");
  const exportMatch = source.match(/^const\s+([A-Za-z0-9_]+)\s*=/m);

  if (exportMatch) {
    const exportName = exportMatch[1];
    context[exportName] = vm.runInContext(`(() => { ${source}; return ${exportName}; })()`, context);
    return exportName;
  }

  vm.runInContext(source, context);
  return null;
}

function loadScripts(context, relativePaths, baseDir) {
  relativePaths.forEach((relativePath) => {
    loadScript(context, path.join(baseDir, relativePath));
  });
  return context;
}

function createContext(initial = {}) {
  const context = { ...initial };
  vm.createContext(context);
  return context;
}

module.exports = {
  createContext,
  createMemoryStorage,
  loadScript,
  loadScripts,
};
