// Build the portable Chinese edition: stage only reviewed files, compile the
// launcher, then write the archive.
import {execFileSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import {copyFile,cp,mkdir,readFile,readdir,rm,stat,writeFile} from 'node:fs/promises'
import {existsSync} from 'node:fs'
import {join,relative,sep} from 'node:path'
import {fileURLToPath} from 'node:url'
import {zipSync} from 'fflate'
import {build} from 'esbuild'
import {plan} from '../scripts/local-setup.mjs'
import {stageShared} from '../companion/build.mjs'
import {models} from '../services/package-catalog.mjs'
import {serverMessages,translateStrings} from './zh/strings.mjs'

const root=fileURLToPath(new URL('../',import.meta.url))
const {version,zhEdition}=JSON.parse(await readFile(join(root,'package.json'),'utf8'))
const name='Humanoit中文版',exe='启动 Humanoit 中文版.exe'
const out=join(root,'output/portable'),stage=join(out,name),runtimes=join(root,'output/portable-runtimes')
const from=(...parts)=>join(root,...parts),to=(...parts)=>join(stage,...parts)

await rm(out,{recursive:true,force:true})
await mkdir(out,{recursive:true})
await stageShared(stage)
await cp(from('output/web'),to('output/web'),{recursive:true})
for(const file of ['web','coffee','donate','usage','usage-page','release-assets'])await cp(from('deploy',file+'.mjs'),to('deploy',file+'.mjs'))
await cp(from('portable/launch.mjs'),to('portable/launch.mjs'))
// The character loader, the official download routine and the library reader
// in one module, with their dependencies.
await build({absWorkingDir:root,entryPoints:[from('portable/character-entry.mjs')],outfile:to('portable/character.mjs'),
  bundle:true,platform:'node',format:'esm',target:'node22.12',logLevel:'warning',
  // The map baker starts copies of itself as workers. Keep Companion's own
  // copy of it as a separate file instead of folding it into this module.
  plugins:[{name:'map-baker',setup(build){
    build.onResolve({filter:/character-maps\/index\.mjs$/},()=>({path:'../services/character-maps/index.mjs',external:true}))
  }}],
  banner:{js:"import {createRequire as createBundleRequire} from 'node:module';const require=createBundleRequire(import.meta.url);"}})
// The character files this editor was tested with. Each user downloads them
// from humanoit.dev after agreeing to Epic's terms. None are in the ZIP.
const pinned=JSON.parse(await readFile(from('portable/character.json'),'utf8'))
const bytes0=Object.values(plan(pinned)).flat().reduce((sum,entry)=>sum+entry.bytes,0)
if(pinned.summary?.bytes!==bytes0)throw Error('portable/character.json has a wrong summary.')
await cp(from('portable/character.json'),to('portable/character.json'))

// The separate Companion archive is not needed, because the launcher already
// runs Companion.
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
// The author allows this edition to include Humanoit's own interface artwork
// (azakhary/humanoit#47). Any other image needs its own permission.
const images=async dir=>(await readdir(dir,{recursive:true,withFileTypes:true})).filter(entry=>entry.isFile()&&/\.(webp|png|jpe?g|gif|avif)$/i.test(entry.name))
const digest=data=>createHash('sha256').update(data).digest('hex')
const own=new Map(await Promise.all((await images(from('public'))).map(async entry=>[digest(await readFile(join(entry.parentPath,entry.name))),entry.name])))
const packed=Object.keys(files).filter(key=>/\.(webp|png|jpe?g|gif|avif)$/i.test(key)&&!key.includes('/python/'))
const foreign=packed.filter(key=>!own.delete(digest(files[key][0]))&&!key.includes('/public/hair-bust/')&&!key.includes('/output/web/hair-bust/'))
if(foreign.length)throw Error('Unknown images in the package:\n'+foreign.join('\n'))
if(own.size)throw Error('Missing interface images:\n'+[...own.values()].join('\n'))
const zip=join(out,'Humanoit-zh-CN-v'+version+(zhEdition>1?'-r'+zhEdition:'')+'-Windows-x64.zip')
await writeFile(zip,zipSync(files))
const longest=Object.keys(files).reduce((a,b)=>b.length>a.length?b:a)
console.log(Object.keys(files).length+' files, '+(bytes/1e6).toFixed(1)+' MB, zip '+((await stat(zip)).size/1e6).toFixed(1)+' MB; longest path '+longest.length+' '+longest)
