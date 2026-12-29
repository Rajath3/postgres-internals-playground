import { build } from 'esbuild'
import { copyFileSync } from 'node:fs'
await build({
  external: ['./inter.woff2'],
  entryPoints: ['src/app.tsx'],
  bundle: true,
  format: 'esm',
  outdir: 'dist',
  target: 'es2020',
  minify: true,
  legalComments: 'linked',
})
copyFileSync(
  'node_modules/@fontsource-variable/inter/files/inter-latin-wght-normal.woff2',
  'dist/inter.woff2',
)
copyFileSync('node_modules/@fontsource-variable/inter/LICENSE', 'dist/font-LICENSE.txt')
copyFileSync('index.html', 'dist/index.html')
await build({
  entryPoints: ['src/pgworker.ts'],
  bundle: true,
  format: 'esm',
  outdir: 'dist',
  target: 'es2022',
  minify: true,
  legalComments: 'linked',
  plugins: [
    {
      name: 'browser-only',
      setup(b) {
        b.onResolve(
          {
            filter:
              /^(node:.*|fs(\/promises)?|path|module|url|crypto|util|stream|child_process|worker_threads|os|zlib)$/,
          },
          (r) => ({ path: r.path, namespace: 'unused-node-imports' }),
        )
        b.onLoad({ filter: /.*/, namespace: 'unused-node-imports' }, () => ({
          contents: 'module.exports = {}',
        }))
      },
    },
  ],
})
for (const name of ['pglite.wasm', 'pglite.data'])
  copyFileSync('node_modules/@electric-sql/pglite/dist/' + name, 'dist/' + name)
copyFileSync('node_modules/@electric-sql/pglite/LICENSE', 'dist/pglite-license.txt')
