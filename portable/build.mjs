// Build the portable Chinese edition: stage only reviewed files, compile the
// launcher, then write the archive.
import {execFileSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import {copyFile,cp,mkdir,readFile,readdir,rm,stat,writeFile} from 'node:fs/promises'
import {existsSync} from 'node:fs'
import {join,relative,sep} from 'node:path'
import {fileURLToPath} from 'node:url'
import {zipSync} from 'fflate'
import {stageShared} from '../companion/build.mjs'
import {models} from '../services/package-catalog.mjs'
import {serverMessages,translateStrings} from './zh/strings.mjs'

const root=fileURLToPath(new URL('../',import.meta.url))
const name='Humanoit中文版',exe='启动 Humanoit 中文版.exe'
const out=join(root,'output/portable'),stage=join(out,name),runtimes=join(root,'output/portable-runtimes')
const from=(...parts)=>join(root,...parts),to=(...parts)=>join(stage,...parts)

await rm(out,{recursive:true,force:true})
await mkdir(out,{recursive:true})
await stageShared(stage)
await cp(from('output/web'),to('output/web'),{recursive:true})
for(const file of ['web','coffee','donate','usage','usage-page'])await cp(from('deploy',file+'.mjs'),to('deploy',file+'.mjs'))
for(const file of ['launch','images'])await cp(from('portable',file+'.mjs'),to('portable',file+'.mjs'))

// The artwork is not covered by the MIT License. List it for the first start
// instead of shipping it. The separate Companion archive holds copies of the
// hair busts and is not needed, because the launcher already runs Companion.
const images=[]
for(const entry of await readdir(to('output/web'),{recursive:true,withFileTypes:true})){
  if(!entry.isFile()||!/\.(webp|png|jpe?g|gif|avif|svg|ico)$/i.test(entry.name))continue
  const file=join(entry.parentPath,entry.name),data=await readFile(file)
  images.push({path:relative(to('output/web'),file).split(sep).join('/'),bytes:data.length,sha256:createHash('sha256').update(data).digest('hex')})
  await rm(file)
}
images.sort((a,b)=>a.path<b.path?-1:1)
await writeFile(to('portable/images.json'),JSON.stringify({files:images}))
await rm(to('public/hair-bust'),{recursive:true,force:true})
await rm(to('output/web/companion'),{recursive:true,force:true})
await cp(join(runtimes,'node/bin'),to('bin'),{recursive:true})

// Chinese guides and messages for the paired assistant, and the licence page.
// Only files the package already has may be replaced.
async function overlay(dir){
  for(const entry of await readdir(from('portable/zh',dir),{withFileTypes:true})){
    const path=join(dir,entry.name)
    if(entry.isDirectory()){await overlay(path);continue}
    if(!existsSync(to(path)))throw Error('Not part of the package: '+path)
    await copyFile(from('portable/zh',path),to(path))
  }
}
for(const dir of ['mcp','skills','public'])await overlay(dir)
await copyFile(to('public/licenses/index.html'),to('output/web/licenses/index.html'))
const used=new Set(),server=await readFile(to('mcp/server.mjs'),'utf8')
await writeFile(to('mcp/server.mjs'),translateStrings(server,'mcp/server.mjs',used))
const unused=serverMessages.filter(text=>!used.has(text))
if(unused.length)throw Error('No longer in the MCP server:\n'+unused.join('\n'))

// NumPy, SciPy and the standard library, without tests and developer files.
const python=join(runtimes,'python')
const extra=/^(include|libs|tcl|Scripts|BUILD|pythonw\.exe)([\\/]|$)|^Lib[\\/](test|idlelib|tkinter|turtledemo|ensurepip|venv|lib2to3)([\\/]|$)|^DLLs[\\/](tcl|tk|_tkinter|_test|_ctypes_test)|^Lib[\\/]site-packages[\\/](pip|pip-.*|_virtualenv\..*|README\.txt|.*\.whl)([\\/]|$)|[\\/](tests|__pycache__)([\\/]|$)/i
await cp(python,to('python'),{recursive:true,filter:source=>!extra.test(relative(python,source))})
// The launcher uses this to recognise folders that are too deep for Windows.
const modules=(await readdir(to('python'),{recursive:true,withFileTypes:true})).filter(entry=>entry.isFile())
  .map(entry=>relative(to('python'),join(entry.parentPath,entry.name))).sort()
await writeFile(to('portable/python.json'),JSON.stringify({files:modules.length,longest:Math.max(...modules.map(name=>name.length)),
  id:createHash('sha256').update(modules.join('\n')).digest('hex').slice(0,8)}))

await mkdir(to('models'))
for(const [id,model] of Object.entries(models)){
  const file=join(runtimes,id+'.task')
  if(!existsSync(file)){
    const response=await fetch(model.url,{signal:AbortSignal.timeout(180000)})
    if(!response.ok)throw Error('Could not download '+id)
    await writeFile(file,new Uint8Array(await response.arrayBuffer()))
  }
  if(createHash('sha256').update(await readFile(file)).digest('hex')!==model.sha256)throw Error('Checksum mismatch for '+id)
  await cp(file,to('models',id+'.task'))
}

await cp(from('output/zh-docs'),stage,{recursive:true})
execFileSync(join(process.env.SystemRoot,'Microsoft.NET/Framework64/v4.0.30319/csc.exe'),['/nologo','/target:winexe','/platform:x64','/optimize+',
  '/codepage:65001','/win32icon:'+from('output/launcher.ico'),'/win32manifest:'+from('portable/launcher.manifest'),
  '/r:System.dll,System.Drawing.dll,System.Windows.Forms.dll','/out:'+to('launcher.exe'),from('portable/Launcher.cs')],{stdio:'inherit'})
await copyFile(to('launcher.exe'),to(exe));await rm(to('launcher.exe'))

const files={}
let bytes=0
async function collect(dir){
  for(const entry of await readdir(dir,{withFileTypes:true})){
    const path=join(dir,entry.name)
    if(entry.isDirectory()){await collect(path);continue}
    if(!entry.isFile())throw Error('Unexpected link '+path)
    const data=await readFile(path),key=relative(out,path).split(sep).join('/')
    bytes+=data.length
    files[key]=[data,{level:/\.(webp|png|jpg|woff2?|zip|task)$/.test(key)?0:9,mtime:(await stat(path)).mtime}]
  }
}
await collect(stage)
const artwork=Object.keys(files).filter(key=>/\.(webp|png|jpe?g|gif|avif)$/i.test(key)&&!key.includes('/python/'))
if(artwork.length)throw Error('Artwork in the package:\n'+artwork.join('\n'))
const zip=join(out,'Humanoit中文版-v1.1.0-Windows-x64.zip')
await writeFile(zip,zipSync(files))
const longest=Object.keys(files).reduce((a,b)=>b.length>a.length?b:a)
console.log(Object.keys(files).length+' files, '+(bytes/1e6).toFixed(1)+' MB, zip '+((await stat(zip)).size/1e6).toFixed(1)+' MB; longest path '+longest.length+' '+longest)
