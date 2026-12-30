import {build} from 'esbuild'
import {copyFileSync,mkdirSync,readFileSync,appendFileSync,cpSync} from 'node:fs'
mkdirSync('dist',{recursive:true})
for(const file of ['physical.html','physical.css'])copyFileSync('src/physical/'+file,'dist/'+file)
appendFileSync('dist/physical.css','\n'+readFileSync('src/copilot/markdown.css','utf8'))
for(const file of ['panda.glb','d405.glb'])copyFileSync('assets/nvidia/'+file,'dist/'+file)
cpSync('assets/nvidia/effectors','dist/effectors',{recursive:true,filter:path=>!path.endsWith('.py')&&!path.includes('__pycache__')})
copyFileSync('assets/nvidia/NOTICE.md','dist/nvidia-notice.md')
await build({entryPoints:['src/physical/physical.js'],outfile:'dist/physical.js',format:'esm',target:'es2022',platform:'browser',bundle:true,minify:true,legalComments:'eof',logLevel:'info'})
