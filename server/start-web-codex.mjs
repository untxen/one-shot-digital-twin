// Ignore all arguments, including any URI passed by Windows. The browser
// asks the connector to start a session separately, after user consent.
import {spawn} from 'node:child_process'
import {fileURLToPath} from 'node:url'
const cwd=fileURLToPath(new URL('../',import.meta.url))
const env={...process.env}
delete env.NODE_PATH
delete env.NODE_OPTIONS
spawn(process.execPath,['server/web-codex.mjs'],{cwd,env,stdio:'ignore',windowsHide:true,detached:true}).unref()
