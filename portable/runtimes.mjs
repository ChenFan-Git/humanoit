// Prepare the pinned Windows runtimes once, through the project's own
// verified installers. Nothing here comes from the developer's computer.
import {cp,mkdir,readdir,rm,writeFile} from 'node:fs/promises'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {fileURLToPath} from 'node:url'
import {execFileSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import {unzipSync} from 'fflate'
import {managedPython,pythonTargets,pythonVersion,version} from '../services/managed-python.mjs'
import {installRuntime,targets} from '../companion/runtimes.mjs'

const out=fileURLToPath(new URL('../output/portable-runtimes/',import.meta.url))
await mkdir(out,{recursive:true})
if(!existsSync(join(out,'node/bin/node.exe'))){
  console.log('Node.js');await installRuntime(join(out,'node'),targets.find(t=>t.platform==='windows'))
}
if(!existsSync(join(out,'python/python.exe'))){
  const home=join(out,'py-home'),env0=join(home,'env'),venv=managedPython(home)
  await rm(home,{recursive:true,force:true})
  await mkdir(env0,{recursive:true})
  // Same pinned uv, Python and wheels as installManagedPython, unpacked here
  // because some Windows installations have no System32\\tar.exe.
  const target=pythonTargets['win32-x64']
  console.log('Downloading '+target.archive)
  const response=await fetch('https://github.com/astral-sh/uv/releases/download/'+version+'/'+target.archive,{signal:AbortSignal.timeout(300000)})
  if(!response.ok)throw Error('Could not download uv (HTTP '+response.status+')')
  const data=new Uint8Array(await response.arrayBuffer())
  if(data.length!==target.size||createHash('sha256').update(data).digest('hex')!==target.sha256)throw Error('uv checksum mismatch')
  await writeFile(join(home,'uv.exe'),unzipSync(data,{filter:({name})=>name==='uv.exe'})['uv.exe'])
  const env={SystemRoot:process.env.SystemRoot,PATH:join(process.env.SystemRoot,'System32'),USERPROFILE:home,TEMP:home,TMP:home,
    LOCALAPPDATA:home,APPDATA:home,UV_NO_CONFIG:'1',UV_NO_PROGRESS:'1',UV_CACHE_DIR:join(home,'cache'),UV_PYTHON_INSTALL_DIR:join(env0,'python'),UV_HTTP_TIMEOUT:'240'}
  const uv=args=>{console.log('uv '+args.slice(0,2).join(' '));execFileSync(join(home,'uv.exe'),args,{cwd:home,env,stdio:'inherit'})}
  uv(['python','install','--no-bin','--no-registry',pythonVersion])
  uv(['venv','--managed-python','--no-python-downloads','--python',pythonVersion,join(env0,'.venv')])
  uv(['pip','install','--python',venv,'--no-index','--require-hashes','--no-build','--requirements',
    fileURLToPath(new URL('../services/character-tools/windows-x64.txt',import.meta.url))])
  const base=join(home,'env/python')
  const name=(await readdir(base,{withFileTypes:true})).find(e=>e.isDirectory()&&/^cpython-3\.12\.\d+-/.test(e.name)).name
  // The standalone CPython build is relocatable, a virtual environment is not.
  await cp(join(base,name),join(out,'python'),{recursive:true})
  await cp(join(home,'env/.venv/Lib/site-packages'),join(out,'python/Lib/site-packages'),{recursive:true})
  const scripts=join(home,'env/.venv/Scripts')
  for(const file of await readdir(scripts))if(/\.dll$/i.test(file)&&!existsSync(join(out,'python',file)))await cp(join(scripts,file),join(out,'python',file))
}
console.log('Ready')
