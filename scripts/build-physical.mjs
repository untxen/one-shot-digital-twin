import {build} from 'esbuild'
import {copyFileSync,mkdirSync,readFileSync,appendFileSync} from 'node:fs'
mkdirSync('dist',{recursive:true})
for(const file of ['physical.html','physical.css'])copyFileSync('src/physical/'+file,'dist/'+file)
appendFileSync('dist/physical.css','\n'+readFileSync('src/copilot/markdown.css','utf8'))
for(const file of ['panda.glb','d405.glb','hand-e.glb'])copyFileSync('assets/nvidia/'+file,'dist/'+file)
copyFileSync('assets/nvidia/NOTICE.md','dist/nvidia-notice.md')
await build({entryPoints:['src/physical/physical.js'],outfile:'dist/physical.js',format:'esm',target:'es2022',platform:'browser',bundle:true,minify:true,legalComments:'eof',logLevel:'info'})
