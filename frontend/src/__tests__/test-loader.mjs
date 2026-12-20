import fs from 'node:fs';
import path from 'node:path';
import { registerHooks } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
import ts from 'typescript';

const testsDir = path.dirname(fileURLToPath(import.meta.url));
const frontendRoot = path.resolve(testsDir, '..', '..');

function resolveWithExtensions(basePath) {
  const candidates = [
    basePath,
    `${basePath}.ts`,
    `${basePath}.tsx`,
    `${basePath}.js`,
    `${basePath}.mjs`,
    path.join(basePath, 'index.ts'),
    path.join(basePath, 'index.tsx'),
    path.join(basePath, 'index.js'),
  ];
  for (const candidate of candidates) {
    if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
      return pathToFileURL(candidate).href;
    }
  }
  return null;
}

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === '@react-native-async-storage/async-storage') {
      return {
        shortCircuit: true,
        url: pathToFileURL(path.join(testsDir, 'mocks', 'async-storage.mjs')).href,
      };
    }

    if (specifier === 'expo-secure-store') {
      return {
        shortCircuit: true,
        url: pathToFileURL(path.join(testsDir, 'mocks', 'expo-secure-store.mjs')).href,
      };
    }

    if (specifier === 'react-native') {
      return {
        shortCircuit: true,
        url: pathToFileURL(path.join(testsDir, 'mocks', 'react-native.mjs')).href,
      };
    }

    if (specifier === 'expo') {
      return {
        shortCircuit: true,
        url: pathToFileURL(path.join(testsDir, 'mocks', 'expo.mjs')).href,
      };
    }

    if (specifier.startsWith('@/')) {
      const targetPath = path.join(frontendRoot, specifier.slice(2));
      const resolved = resolveWithExtensions(targetPath);
      if (resolved) {
        return { shortCircuit: true, url: resolved };
      }
    }

    if (
      (specifier.startsWith('./') || specifier.startsWith('../')) &&
      context.parentURL?.startsWith('file:')
    ) {
      const parentDir = path.dirname(fileURLToPath(context.parentURL));
      const targetPath = path.resolve(parentDir, specifier);
      const resolved = resolveWithExtensions(targetPath);
      if (resolved) {
        return { shortCircuit: true, url: resolved };
      }
    }

    return nextResolve(specifier, context);
  },

  load(url, context, nextLoad) {
    if (url.startsWith('file:') && (url.endsWith('.ts') || url.endsWith('.tsx'))) {
      const filePath = fileURLToPath(url);
      const rawSource = fs.readFileSync(filePath, 'utf8');
      const { outputText } = ts.transpileModule(rawSource, {
        fileName: filePath,
        compilerOptions: {
          module: ts.ModuleKind.ESNext,
          target: ts.ScriptTarget.ES2022,
          jsx: ts.JsxEmit.ReactJSX,
        },
      });
      return {
        shortCircuit: true,
        format: 'module',
        source: outputText,
      };
    }

    return nextLoad(url, context);
  },
});
