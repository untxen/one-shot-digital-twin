import {build} from 'esbuild'
import {readFileSync as read, writeFileSync as write,copyFileSync as copy,mkdirSync,readdirSync,unlinkSync} from 'node:fs'
import * as icons from 'lucide'
mkdirSync('dist',{recursive:true})
const src=[
 'src/editor/main.js',
 'src/editor/authoring.js',
 'src/editor/workspace.js',
 'src/editor/snap-panel.js',
 'src/editor/path-editor.js',
 'src/editor/guide-code.js',
 'src/automation/flows/st-lab.js',
 'src/physical/r03-ui.js',
 'src/physical/end-tools.js',
 'src/physical/effector-picker.js',
 'src/physics/soft/panel.js',
 'src/automation/flows/flow-results.js',
 'src/rendering/record-panel.js',
 'src/editor/index.html',
 'src/rendering/trace.js',
 'src/automation/flows/flow.js',
 'src/copilot/pilot.js',
 'src/copilot/commands.js',
 'src/rendering/lighting.js',
 'src/factory/factory.js',
 'src/industrial/signals.js',
 'src/factory/logistics/dispatch.js',
 'src/factory/cnc/cnc-panel.js',
 'src/automation/models/models.js',
 'src/automation/models/model-diagram.js',
 'src/visits/walk.js',
 'src/copilot/walk-pilot.js',
 'src/copilot/conversation.js',
 'src/visits/walk-lights.js',
 'src/visits/visit.js',
 'src/visits/visit-chat.js',
 'src/editor/gallery.js',
 'src/editor/onboarding.js',
 'src/visits/visit-people.js',
 'src/people/people-panel.js',
 'src/physics/clamp-panel.js',
 'src/safety/safety-panel.js',
 'src/electrical/eplan-panel.js',
 'src/visits/share-visit.js',
 'src/physics/experiments.js',
].map(x=>read(x,'utf8')).join('\n')
const glyphs=Object.fromEntries([...new Set(src.match(/\b[A-Z][A-Za-z0-9]*\b/g))].filter(k=>Array.isArray(icons[k])).map(k=>[k,icons[k]]))
write('src/editor/icons.json',JSON.stringify(glyphs))
const copypaths=[
 'src/editor/index.html',
 'assets/branding/axis.svg',
 'src/editor/style.css',
 'assets/plant/plant.bin',
 'assets/people/operario.glb',
 'assets/people/operaria.glb',
 'assets/plant/simready.txt',
 'src/editor/isolation.js',
 'src/editor/start.js',
 'src/visits/voice.js',
]
copypaths.push(...readdirSync('assets/textures').filter(n=>/^pbr-[a-z]+-[a-z_]+\.jpg$/.test(n)).map(n=>'assets/textures/'+n))
copy('examples/Nova_Cola_07_EPLAN.csv','dist/Nova_Cola_07_EPLAN.csv')
for(const image of readdirSync('examples').filter(n=>/^[a-z0-9-]+\.jpg$/.test(n)))copy('examples/'+image,'dist/gallery-'+image)
for(const n of copypaths)copy(n,'dist/'+n.split('/').pop())
write('dist/style.css',read('src/editor/style.css','utf8')+'\n'+read('src/visits/visit-chat.css','utf8')+'\n'+read('src/copilot/walk-pilot.css','utf8')+'\n'+read('src/editor/onboarding.css','utf8')+'\n'+read('src/copilot/capture.css','utf8')+'\n'+read('src/visits/visit-people.css','utf8')+'\n'+read('src/people/people-panel.css','utf8')+'\n'+read('src/visits/share-visit.css','utf8')+'\n'+read('src/physics/clamp-panel.css','utf8')+'\n'+read('src/safety/safety-panel.css','utf8')+'\n'+read('src/safety/safety-pilot.css','utf8')+'\n'+read('src/electrical/eplan-panel.css','utf8')+'\n'+read('src/automation/models/model-diagram.css','utf8')+'\n'+read('src/copilot/markdown.css','utf8'))
write('dist/style.css',read('dist/style.css','utf8')+'\n'+read('src/physical/r03.css','utf8'))
for(const sheet of ['src/physics/soft/panel.css','src/physical/end-tools.css','src/automation/flows/flow-results.css','src/editor/authoring.css','src/editor/workspace.css','src/editor/ambient.css','src/editor/path-editor.css','src/editor/snap-panel.css','src/automation/flows/st-lab.css','src/automation/flows/st-navigator.css'])write('dist/style.css',read('dist/style.css','utf8')+'\n'+read(sheet,'utf8'))
copy('node_modules/@fontsource-variable/inter/files/inter-latin-wght-normal.woff2','dist/inter.woff2')
for(const ext of ['js','wasm'])copy('node_modules/@openusd-wasm/core/dist/openusd_pxr_wasm.'+ext,'dist/openusd_pxr_wasm.'+ext)
write('dist/_headers','/*\n  Cross-Origin-Opener-Policy: same-origin\n  Cross-Origin-Embedder-Policy: require-corp\n  Cross-Origin-Resource-Policy: same-origin\n  X-Content-Type-Options: nosniff\n')
let credits=''
for(const pkg of ['peerjs','three','three-mesh-bvh','three-gpu-pathtracer','@dimforge/rapier3d-compat','@openusd-wasm/core','@openusd-wasm/pxr','@openusd-wasm/three-loader','@openusd-wasm/utils','@fontsource-variable/inter','lucide','fflate','marked']){
 const root='node_modules/'+pkg+'/'
 const metadata=JSON.parse(read(root+'package.json'))
 credits+=pkg+' '+metadata.version+' · '+metadata.license+'\n'
 for(const file of ['LICENSE','LICENSE.txt','LICENSE.md','LICENSE-MIT','OFL.txt'])try{credits+=read(root+file,'utf8')+'\n';break}catch{}
}
import {realpathSync} from 'node:fs'
import {dirname} from 'node:path'
const modules=dirname(realpathSync('node_modules/peerjs'))
for(const name of ['eventemitter3','peerjs-js-binarypack','@msgpack/msgpack','webrtc-adapter','sdp']){
 const dir=(name==='sdp'?dirname(realpathSync(modules+'/webrtc-adapter')):modules)+'/'+name+'/'
 credits+=name+'\n'+read(dir+(name==='webrtc-adapter'?'LICENSE.md':'LICENSE'),'utf8')+'\n'
}
write('dist/credits.txt',credits)
const result=await build({metafile:true,entryPoints:['src/editor/main.js','src/openusd/usd-worker.js','src/rendering/cpu-worker.js','src/rendering/bvh-worker.js'],outdir:'dist',entryNames:'[name]',format:'esm',target:'es2022',platform:'browser',splitting:true,bundle:true,minify:true,chunkNames:'part-[hash]',legalComments:'eof',logLevel:'info',external:['node:*']})
for(const name of readdirSync('dist')){
 if(/^part-[A-Z0-9]{8}\.js$/.test(name)&&!Object.hasOwn(result.metafile.outputs,'dist/'+name))unlinkSync('dist/'+name)
}
await import('./build-physical.mjs')

