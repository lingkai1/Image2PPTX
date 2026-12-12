#!/usr/bin/env node
/**
 * Bundle `src/client/index.ts` into DSH's lazy-CJS browser format (`lib/client.js`)
 * with scoped CSS Modules and deferred stylesheet metadata.
 */

import { createHash } from 'node:crypto'
import { realpathSync } from 'node:fs'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { dirname, posix, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import vm from 'node:vm'
import * as esbuild from 'esbuild'

const CLIENT_EXTERNALS = new Set([
  'react',
  'react/jsx-runtime',
  '@deepseek-ai/dsh-client-ui-primitives',
  '@deepseek-ai/dsh-client-store',
  '@deepseek-ai/cordis',
])

const CLIENT_SPECIFIER_REWRITES = new Map([
  ['@deepseek-ai/dsh-client-ui-primitives/client', '@deepseek-ai/dsh-client-ui-primitives'],
])

const RELATIVE_CSS_URL_RE = /url\(\s*(['"]?)(?!data:|https?:|#|\/)([^'")\s]+)\1\s*\)/i

/**
 * Compile one `*.module.css` file into a deterministic scoped class map and minified CSS text.
 * @param {{ packageId: string; packageDir: string; filePath: string }} params
 * @returns {Promise<{ relPath: string; classMap: Record<string, string>; cssText: string }>}
 */
async function compileCssModule({ packageId, packageDir, filePath }) {
  const source = await readFile(filePath, 'utf8')
  const relPath = relative(packageDir, filePath).split(/[/\\]/).join(posix.sep)

  const hash = createHash('sha256')
    .update(`${packageId}:${relPath}:${source}`)
    .digest('hex')
    .slice(0, 6)
  const safePkg = packageId.replace(/[^A-Za-z0-9_-]/g, '_')
  const virtualFile = `${safePkg}_${hash}.module.css`

  const compiled = await esbuild.build({
    stdin: {
      contents: 'import styles from "__dsh_css_module__"; module.exports = styles;',
      resolveDir: dirname(filePath),
      loader: 'js',
    },
    bundle: true,
    write: false,
    format: 'cjs',
    outdir: 'out',
    minifyWhitespace: true,
    minifySyntax: true,
    minifyIdentifiers: false,
    plugins: [
      {
        name: 'dsh-local-css',
        setup(build) {
          build.onResolve({ filter: /^__dsh_css_module__$/ }, () => ({
            path: virtualFile,
            namespace: 'dsh-local-css',
          }))
          build.onLoad({ filter: /.*/, namespace: 'dsh-local-css' }, () => ({
            contents: source,
            loader: 'local-css',
            resolveDir: dirname(filePath),
          }))
        },
      },
    ],
  })

  const jsOut = compiled.outputFiles.find((f) => f.path.endsWith('.js'))
  const cssOut = compiled.outputFiles.find((f) => f.path.endsWith('.css'))
  if (!jsOut || !cssOut) {
    throw new Error(`Failed to compile CSS module ${relPath}`)
  }

  const cssText = cssOut.text.trim()
  if (RELATIVE_CSS_URL_RE.test(cssText)) {
    throw new Error(`Relative CSS url() is not supported in ${relPath}`)
  }

  const sandbox = { module: { exports: {} }, exports: {} }
  vm.runInNewContext(jsOut.text, sandbox)

  return {
    relPath,
    classMap: sandbox.module.exports,
    cssText,
  }
}

/**
 * Build `lib/client.js` as a DSH lazy-CJS module registration bundle.
 *
 * @param {{ packageDir?: string }} [options]
 * @returns {Promise<{ clientPath: string }>}
 */
export async function buildClientBundle(options = {}) {
  const scriptDir = dirname(fileURLToPath(import.meta.url))
  const packageDir = resolve(options.packageDir ?? resolve(scriptDir, '..'))
  const manifest = JSON.parse(await readFile(resolve(packageDir, 'package.json'), 'utf8'))
  if (typeof manifest?.name !== 'string' || !manifest.name) {
    throw new Error(`Invalid package.json name in ${packageDir}`)
  }
  const packageId = manifest.name

  const entryPath = resolve(packageDir, 'src/client/index.ts')
  const clientPath = resolve(packageDir, 'lib/client.js')
  const stylesheets = new Map()

  const result = await esbuild.build({
    entryPoints: [entryPath],
    bundle: true,
    write: false,
    format: 'cjs',
    platform: 'browser',
    jsx: 'automatic',
    target: 'es2022',
    define: {
      'process.env.NODE_ENV': JSON.stringify(process.env.NODE_ENV ?? 'production'),
    },
    external: [...CLIENT_EXTERNALS, ...CLIENT_SPECIFIER_REWRITES.keys()],
    plugins: [
      {
        name: 'dsh-client-externals',
        setup(build) {
          build.onResolve({ filter: /^@deepseek-ai\// }, (args) => {
            const rewritten = CLIENT_SPECIFIER_REWRITES.get(args.path) ?? args.path
            if (!CLIENT_EXTERNALS.has(rewritten)) {
              throw new Error(
                `Disallowed @deepseek-ai runtime import in client bundle: ${args.path}`,
              )
            }
            return { path: rewritten, external: true }
          })
        },
      },
      {
        name: 'dsh-client-css-modules',
        setup(build) {
          build.onResolve({ filter: /\.module\.css$/ }, (args) => ({
            path: resolve(args.resolveDir, args.path),
          }))
          build.onLoad({ filter: /\.module\.css$/ }, async (args) => {
            const compiled = await compileCssModule({
              packageId,
              packageDir,
              filePath: args.path,
            })
            stylesheets.set(compiled.relPath, compiled.cssText)
            const tagId = `${packageId}/${compiled.relPath}`
            const cssInjector = [
              `const __css = ${JSON.stringify(compiled.cssText)};`,
              `const __tagId = ${JSON.stringify(tagId)};`,
              `const __pkgId = ${JSON.stringify(packageId)};`,
              `const __relPath = ${JSON.stringify(compiled.relPath)};`,
              `if (typeof document !== 'undefined' && document.head) {`,
              `  const __managed = document.querySelector('style[data-plugin=' + JSON.stringify(__pkgId) + '][data-path=' + JSON.stringify(__relPath) + ']');`,
              `  if (!__managed) {`,
              `    let __tag = document.querySelector('style[data-plugin-css=' + JSON.stringify(__tagId) + ']');`,
              `    if (!__tag) {`,
              `      __tag = document.createElement('style');`,
              `      __tag.dataset.plugin = __pkgId;`,
              `      __tag.dataset.pluginCss = __tagId;`,
              `      document.head.appendChild(__tag);`,
              `    }`,
              `    if (__tag.textContent !== __css) __tag.textContent = __css;`,
              `  }`,
              `}`,
              `export default ${JSON.stringify(compiled.classMap)};`,
            ].join('\n')
            return {
              contents: cssInjector,
              loader: 'js',
            }
          })
        },
      },
    ],
  })

  const output = result.outputFiles[0]
  if (!output) {
    throw new Error(`esbuild produced no client output for ${entryPath}`)
  }

  const body = output.text.replace(/^"use strict";\r?\n/, '').trim()
  const stylesheetEntries = [...stylesheets.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([relPath, cssText]) => `${JSON.stringify(relPath)}:{text:context=>${JSON.stringify(cssText)}}`)
    .join(',')

  const wrapped =
    `window.__ModuleLoader__.load({id:${JSON.stringify(packageId)},factory:require=>{"use strict";var module={exports:{}};var exports=module.exports;Object.defineProperty(exports,Symbol.toStringTag,{value:\`Module\`});${body}\nif(module.exports&&typeof module.exports==="object"&&!Object.getOwnPropertyDescriptor(module.exports,Symbol.toStringTag)){Object.defineProperty(module.exports,Symbol.toStringTag,{value:\`Module\`})}return module.exports},meta:()=>({stylesheets:{${stylesheetEntries}}})});\n`

  await mkdir(dirname(clientPath), { recursive: true })
  await writeFile(clientPath, wrapped, 'utf8')
  return { clientPath }
}

function isDirectCliRun() {
  if (!process.argv[1]) {
    return false
  }
  try {
    return (
      realpathSync(fileURLToPath(import.meta.url)) ===
      realpathSync(resolve(process.argv[1]))
    )
  } catch {
    return false
  }
}

if (isDirectCliRun()) {
  buildClientBundle()
    .then(({ clientPath }) => {
      console.log(`Built client bundle: ${clientPath}`)
    })
    .catch((err) => {
      console.error(err instanceof Error ? err.message : String(err))
      process.exitCode = 1
    })
}
