/**
 * Single-file client + ESM host build for a DSH plugin (mirrors dsh-notification's
 * build, with two Windows-safety fixes: plugin id is read from package.json
 * instead of being hardcoded, and tsc is invoked through its direct JS path so
 * the build works on Windows without a shell).
 *
 * - Host half: plain ESM for Node. @deepseek-ai/dsh-* and @deepseek-ai/cordis
 *   stay external (the app's node_modules provides them); schemastery and zod
 *   are bundled (the plugin Loader validates Config against the schema).
 * - Invariant companion: same shape, dormant unless the dsh-invariants service
 *   is present in the host composition.
 * - Client half: ONE CJS bundle wrapped in the window.__ModuleLoader__ factory
 *   handshake (the web server serves exactly /plugins/<name>/client.js).
 *   @deepseek-ai/dsh-* and react stay external.
 */
import { build } from 'esbuild'
import { existsSync, mkdirSync, readFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { join } from 'node:path'

const pkg = JSON.parse(readFileSync('package.json', 'utf8'))
const pluginId = pkg.name

mkdirSync('lib', { recursive: true })

const dshExternal = ['@deepseek-ai/cordis', '@deepseek-ai/dsh-*']

if (existsSync(join('src', 'index.ts'))) {
  await build({
    entryPoints: ['src/index.ts'],
    outfile: 'lib/index.js',
    bundle: true,
    format: 'esm',
    platform: 'node',
    target: ['node20'],
    sourcemap: true,
    external: dshExternal,
    logLevel: 'info',
  })
}

if (existsSync(join('src', 'format.ts'))) {
  await build({
    entryPoints: ['src/format.ts'],
    outfile: 'lib/format.js',
    bundle: true,
    format: 'esm',
    platform: 'node',
    target: ['node20'],
    sourcemap: true,
    logLevel: 'info',
  })
}

if (existsSync(join('src', 'invariant.ts'))) {
  await build({
    entryPoints: ['src/invariant.ts'],
    outfile: 'lib/invariant.js',
    bundle: true,
    format: 'esm',
    platform: 'node',
    target: ['node20'],
    sourcemap: true,
    external: dshExternal,
    logLevel: 'info',
  })
}

if (existsSync(join('src', 'client', 'index.tsx'))) {
  await build({
    entryPoints: ['src/client/index.tsx'],
    outfile: 'lib/client.js',
    bundle: true,
    format: 'cjs',
    platform: 'browser',
    target: ['es2022'],
    sourcemap: true,
    jsx: 'automatic',
    external: [...dshExternal, 'react', 'react-dom', 'react/jsx-runtime', 'react/jsx-dev-runtime', 'scheduler'],
    banner: {
      js: `window.__ModuleLoader__.load({ id: '${pluginId}', factory: (require) => { var module = { exports: {} }; var exports = module.exports;`,
    },
    footer: {
      js: 'return module.exports; } });',
    },
    logLevel: 'info',
  })
}

// Types only. Run tsc's JS entry through the current Node: on Windows neither
// node_modules/.bin/tsc (needs a shell) nor bin/tsc (extension-less sh script)
// is directly executable by execFileSync.
execFileSync(process.execPath, [join('node_modules', 'typescript', 'lib', 'tsc.js'), '-p', 'tsconfig.json'], { stdio: 'inherit' })
