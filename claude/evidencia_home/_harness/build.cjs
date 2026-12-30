// Bundle del harness del home. esbuild de Linux vive en ~/tools (el de client/node_modules es de Windows).
const path = require('path')
const ROOT = path.resolve(__dirname, '../../..')
const esbuild = require(path.join(process.env.HOME, 'tools/node_modules/esbuild'))
esbuild.build({
  entryPoints: [path.join(__dirname, 'home.jsx')], bundle: true, format: 'iife', platform: 'browser',
  outfile: path.join(__dirname, 'home.bundle.js'), jsx: 'automatic', logLevel: 'warning',
  nodePaths: [path.join(ROOT, 'client/node_modules')],
  loader: { '.png': 'dataurl', '.jpg': 'dataurl', '.svg': 'dataurl', '.woff2': 'dataurl', '.css': 'empty', '.webp': 'dataurl', '.glb': 'dataurl' },
  define: { 'import.meta.env': '{"VITE_DEMO_MODE":"true","DEV":false,"MODE":"production"}', 'import.meta.env.VITE_DEMO_MODE': '"true"', global: 'window', 'process.env.NODE_ENV': '"production"' },
  plugins: [{ name: 'stub-user', setup(b) { b.onResolve({ filter: /context\/UserContext(\.jsx)?$/ }, () => ({ path: path.join(__dirname, 'UserStub.jsx') })) } }],
}).then(() => console.log('ok')).catch(e => { console.error(e.message); process.exit(1) })
