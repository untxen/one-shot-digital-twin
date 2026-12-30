import {telemetry} from './industrial/telemetry.mjs'
import {physicalAPI} from './physical-api.mjs'
import {r03API,closeR03} from './r03.mjs'
import {dictate} from './copilot/dictation.mjs'
import {localDictation} from './copilot/whisper.mjs'
import {bridge,pairCode} from './copilot/bridge.mjs'
import {createVisitHost} from './visits/host-visit.mjs'
import http from 'node:http'
import fs from 'node:fs'
import path from 'node:path'
import {fileURLToPath} from 'node:url'
const dir=fileURLToPath(new URL('../dist/',import.meta.url))
const types={'.png':'image/png','.zip':'application/zip','.csv':'text/csv; charset=utf-8','.glb':'model/gltf-binary','.jpg':'image/jpeg','.bin':'application/octet-stream','.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.woff2':'font/woff2','.wasm':'application/wasm','.svg':'image/svg+xml','.txt':'text/plain; charset=utf-8'}
const visits=createVisitHost()
const server=http.createServer((req,res)=>{
 const port=req.socket.localPort
 if(req.headers.host!=='127.0.0.1:'+port){res.writeHead(403);res.end();return}
 res.setHeader('X-Frame-Options','DENY')
 if(req.url.startsWith('/api/r03/'))return r03API(req,res,port)
 if(req.url==='/api/physical'||req.url==='/api/physical/profiles')return physicalAPI(req,res,port)
 if(req.url==='/api/visits')return visits.handle(req,res,port)
 if(req.url==='/api/dictate')return dictate(req,res,port,localDictation)
 if(req.url==='/api/telemetry')return telemetry(req,res,port)
 if(req.url.startsWith('/api/')||req.url==='/mcp')return bridge(req,res,port)
 if(req.method!=='GET'&&req.method!=='HEAD'){res.writeHead(405);res.end();return}
 let f
 try{f=decodeURIComponent(new URL(req.url,'http://127.0.0.1').pathname).slice(1)||'index.html'}catch{res.writeHead(400);res.end();return}
 if(!/^(?:[a-zA-Z0-9_.-]+|effectors\/[a-z0-9-]+\.(?:png|zip))$/.test(f)||!types[path.extname(f)]||!fs.existsSync(path.join(dir,f))){res.writeHead(404);res.end();return}
 res.writeHead(200,{'Content-Type':types[path.extname(f)],'Cache-Control':'no-cache','Cross-Origin-Opener-Policy':'same-origin','Cross-Origin-Embedder-Policy':'require-corp','Cross-Origin-Resource-Policy':'same-origin','X-Content-Type-Options':'nosniff'})
 fs.createReadStream(path.join(dir,f)).pipe(res)
})
server.on('close',()=>visits.shutdown())
server.on('close',closeR03)
process.once('exit',closeR03)
server.listen(Number(process.env.PORT||4173),'127.0.0.1',()=>{
 console.log('Axis · http://127.0.0.1:'+server.address().port)
 if(process.env.AXIS_SITE_ORIGIN)pairCode()
})
