import {build} from 'esbuild'
import {readFileSync as read, writeFileSync as write,copyFileSync as copy,mkdirSync,readdirSync,unlinkSync} from 'node:fs'
import * as icons from 'lucide'
mkdirSync('dist',{recursive:true})
const src=['main.js','index.html','trace.js','flow.js','pilot.js','commands.js','lighting.js','factory.js','signals.js','dispatch.js','cnc-panel.js','models.js','walk.js','walk-pilot.js','conversation.js','walk-lights.js','visit.js','visit-chat.js','gallery.js','onboarding.js','experiments.js'].map(x=>read('src/'+x,'utf8')).join('\n')
const glyphs=Object.fromEntries([...new Set(src.match(/\b[A-Z][A-Za-z0-9]*\b/g))].filter(k=>Array.isArray(icons[k])).map(k=>[k,icons[k]]))
write('src/icons.json',JSON.stringify(glyphs))
const copypaths=['index.html','axis.svg','style.css','plant.bin','simready.txt','isolation.js','start.js','voice.js']
copypaths.push(...readdirSync('src').filter(n=>/^pbr-[a-z]+-[a-z_]+\.jpg$/.test(n)))
for(const image of readdirSync('examples').filter(n=>/^[a-z0-9-]+\.jpg$/.test(n)))copy('examples/'+image,'dist/gallery-'+image)
for(const n of copypaths)copy('src/'+n,'dist/'+n)
write('dist/style.css',read('src/style.css','utf8')+'\n'+read('src/visit-chat.css','utf8')+'\n'+read('src/walk-pilot.css','utf8')+'\n'+read('src/onboarding.css','utf8'))
copy('node_modules/@fontsource-variable/inter/files/inter-latin-wght-normal.woff2','dist/inter.woff2')
for(const ext of ['js','wasm'])copy('node_modules/@openusd-wasm/core/dist/openusd_pxr_wasm.'+ext,'dist/openusd_pxr_wasm.'+ext)
write('dist/_headers','/*\n  Cross-Origin-Opener-Policy: same-origin\n  Cross-Origin-Embedder-Policy: require-corp\n  Cross-Origin-Resource-Policy: same-origin\n  X-Content-Type-Options: nosniff\n')
let credits=''
for(const pkg of ['three','three-mesh-bvh','three-gpu-pathtracer','@dimforge/rapier3d-compat','@openusd-wasm/core','@openusd-wasm/pxr','@openusd-wasm/three-loader','@openusd-wasm/utils','@fontsource-variable/inter','lucide','fflate']){
 const root='node_modules/'+pkg+'/'
 const metadata=JSON.parse(read(root+'package.json'))
 credits+=pkg+' '+metadata.version+' · '+metadata.license+'\n'
 for(const file of ['LICENSE','LICENSE.txt','LICENSE.md','LICENSE-MIT','OFL.txt'])try{credits+=read(root+file,'utf8')+'\n';break}catch{}
}
write('dist/credits.txt',credits)
const result=await build({metafile:true,entryPoints:['src/main.js','src/usd-worker.js','src/cpu-worker.js','src/bvh-worker.js'],outdir:'dist',format:'esm',target:'es2022',platform:'browser',splitting:true,bundle:true,minify:true,chunkNames:'part-[hash]',legalComments:'eof',logLevel:'info',external:['node:*']})
for(const name of readdirSync('dist')){
 if(/^part-[A-Z0-9]{8}\.js$/.test(name)&&!Object.hasOwn(result.metafile.outputs,'dist/'+name))unlinkSync('dist/'+name)
}

