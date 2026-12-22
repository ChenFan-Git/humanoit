// Entry point of the portable Chinese edition. The EXE starts this file with
// the bundled Node.js. It serves the static editor and starts Companion in
// the same process, on loopback only. Lines starting with "@" are read by the
// EXE, and the EXE answers on standard input.
//
// The character files come from humanoit.dev, as the original author allows
// (azakhary/humanoit#47): they are downloaded to this computer first, only
// after the user has agreed to Epic's terms, and never ship in the ZIP.
import {constants,copyFileSync,existsSync,mkdirSync,mkdtempSync,readdirSync,readFileSync,realpathSync,renameSync,rmSync} from 'node:fs'
import {mkdir,readFile,rename,rm,writeFile} from 'node:fs/promises'
import {createHash} from 'node:crypto'
import {once} from 'node:events'
import {createInterface} from 'node:readline'
import {dirname,join} from 'node:path'
import {fileURLToPath,pathToFileURL} from 'node:url'

// The web server compares real paths, so a short (8.3) or linked path to this
// folder must be resolved before any module is loaded from it.
const root=realpathSync.native(dirname(dirname(fileURLToPath(import.meta.url))))
process.chdir(root)
const load=name=>import(pathToFileURL(join(root,name)))
const say=(kind,text)=>process.stdout.write('@'+kind+' '+text+'\n')
const site='https://humanoit.dev'
const sha256=bytes=>createHash('sha256').update(bytes).digest('hex')

// The EXE writes "agree" once the user accepts the terms. When it closes the
// pipe, stop as well.
const answers=[]
let waiting=null
if(process.argv.includes('--attached')){
  const lines=createInterface({input:process.stdin})
  lines.on('line',line=>{
    if(waiting){const done=waiting;waiting=null;done(line.trim())}
    else answers.push(line.trim())
  })
  lines.on('close',()=>process.exit(0))
}
const answer=()=>answers.length?Promise.resolve(answers.shift()):new Promise(done=>{waiting=done})

// Converting a character's original format needs NumPy and SciPy. Use the
// bundled copy so it does not depend on GitHub or PyPI. Windows cannot load
// modules whose full path reaches 260 characters, so a deeply nested folder
// runs Python from a copy in the data folder instead.
async function preparePython(){
  const bundled=join(root,'python')
  if(process.env.HUMANOIT_CHARACTER_PYTHON||!existsSync(bundled))return
  const {id,files,longest}=JSON.parse(readFileSync(join(root,'portable','python.json'),'utf8'))
  const fits=folder=>folder.length+1+longest<260
  let folder=bundled
  if(!fits(bundled)){
    const {humanoitPaths}=await load('services/humanoit-home.mjs')
    const base=join(humanoitPaths().root,'Runtimes')
    folder=join(base,'cn-python-'+id)
    const incomplete='程序文件不完整，通常是因为所在文件夹的路径太长。请把压缩包重新完整解压到较短的路径（例如 D:\\Humanoit），再启动。'
    if(!fits(folder))throw Error(incomplete)
    if(!existsSync(folder)){
      mkdirSync(base,{recursive:true})
      const partial=mkdtempSync(join(base,'.cn-python-'))
      try{
        let count=0
        const copy=(from,to)=>{
          for(const entry of readdirSync(from,{withFileTypes:true})){
            const source=join(from,entry.name),target=join(to,entry.name)
            if(entry.isDirectory()){mkdirSync(target);copy(source,target)}
            else{copyFileSync(source,target);count++}
          }
        }
        copy(bundled,partial)
        if(count<files)throw Error(incomplete)
        // Virus scanners can hold new files open for a moment.
        for(let attempt=0;;attempt++){
          try{renameSync(partial,folder);break}
          catch(error){
            if(existsSync(folder))break
            if(attempt===20||!['EPERM','EACCES','EBUSY'].includes(error.code))throw error
            await new Promise(done=>setTimeout(done,250))
          }
        }
      }finally{rmSync(partial,{recursive:true,force:true,maxRetries:3})}
    }
    console.log('Long folder path, using Python from '+folder)
  }
  process.env.HUMANOIT_CHARACTER_PYTHON=join(folder,'python.exe')
}

// The two Apache 2.0 landmark models ship in the ZIP. Companion and the
// editor's library both check their pinned hashes before use.
async function seedModels(home){
  const {companionPaths}=await load('services/humanoit-home.mjs')
  const {featureObjects}=await load('portable/character.mjs')
  const library=join(home,'PrivateAssets','Library')
  for(const name of ['face','pose']){
    const source=join(root,'models',name+'.task')
    if(!existsSync(source))continue
    const targets=[join(library,featureObjects[name].sha256)]
    if(!process.env.HUMANOIT_PACKAGES_ROOT)targets.push(join(companionPaths().root,name+'.task'))
    for(const file of targets){
      if(existsSync(file))continue
      const partial=file+'.'+process.pid+'.part'
      try{
        mkdirSync(dirname(file),{recursive:true})
        copyFileSync(source,partial,constants.COPYFILE_EXCL)
        renameSync(partial,file)
      }catch(error){
        rmSync(partial,{force:true})
        console.error('Landmark model not prepared: '+error.message)
      }
    }
  }
}

// Network messages in plain Chinese. The original error goes to the log.
function downloadError(error){
  console.error(error)
  const text=String(error?.message||error)
  if(/HTTP (403|404|410)/.test(text))return 'humanoit.dev 上找不到所需的文件，可能是官方已经更新。请到 GitHub 下载最新的中文整合版。'
  if(/Hash check|Unexpected|digest|mismatch/i.test(text))return '下载的文件没有通过校验，已经丢弃。请重新启动再试一次。'
  if(/ENOSPC/.test(text))return '磁盘空间不足，无法保存角色文件。请清理磁盘后重新启动。'
  if(/EACCES|EPERM/.test(text))return '没有权限写入数据文件夹。请检查用户文件夹下的 Humanoit 文件夹后重新启动。'
  return '无法从 humanoit.dev 下载角色文件。请检查网络连接后重新启动。'
}

// Pinned at build time, so the editor gets the files it was tested with.
// If the site no longer has them, the current manifest is the only choice.
async function download(home){
  const pinned=JSON.parse(await readFile(join(root,'portable','character.json'),'utf8'))
  const {install,plan}=await load('portable/character.mjs')
  const total=Object.values(plan(pinned)).flat().reduce((sum,entry)=>sum+entry.bytes,0)
  let done=0,shown=0
  const tick=force=>{
    const now=Date.now()
    if(force||now-shown>250){shown=now;say('progress',done+' '+total)}
  }
  const counted=manifest=>async url=>{
    if(url.endsWith('/manifest.json'))
      return manifest?new Response(JSON.stringify(manifest)):fetch(url,{signal:AbortSignal.timeout(60000)})
    const response=await fetch(url,{signal:AbortSignal.timeout(900000)})
    if(!response.ok||!response.body)return response
    const counter=new TransformStream({transform(chunk,out){done+=chunk.length;tick();out.enqueue(chunk)}})
    return new Response(response.body.pipeThrough(counter),{status:response.status,headers:response.headers})
  }
  const sizes=new Map(Object.values(plan(pinned)).flat().map(entry=>[entry.name,entry.bytes]))
  const log=line=>{
    console.log(line)
    const kept=line.match(/^Kept\s+\S+?\/(.+)$/)
    if(kept){done+=sizes.get(kept[1])||0;tick(true)}
  }
  tick(true)
  try{await install({home,source:site+'/character',request:counted(pinned),log})}
  catch(error){
    if(!/HTTP (404|410)/.test(error.message))throw error
    console.log('The pinned character files are gone. Using the current manifest.')
    done=0
    await install({home,source:site+'/character',request:counted(null),log})
  }
  tick(true)
}

// The record of the user's agreement stays beside the downloaded files.
const consentFile=home=>join(home,'PrivateAssets','zh-edition-terms.json')

async function character(home){
  const {localModelOnly}=await load('portable/character.mjs')
  const prepared=async()=>{
    try{return await localModelOnly(home,true)}
    catch(error){console.log('Character files not ready: '+error.message);return null}
  }
  let model=await prepared()
  if(model)return model
  if(!existsSync(consentFile(home))){
    const {bytes}=JSON.parse(await readFile(join(root,'portable','character.json'),'utf8')).summary
    say('terms',String(bytes))
    if(await answer()!=='agree')process.exit(0)
    await mkdir(join(home,'PrivateAssets'),{recursive:true})
    await writeFile(consentFile(home),JSON.stringify({terms:'https://www.unrealengine.com/eula/unrealengine',
      acceptedAt:new Date().toISOString(),by:'Humanoit 中文整合版'})+'\n')
  }else say('note','正在补全角色文件…')
  try{await download(home)}
  catch(error){throw Error(downloadError(error))}
  model=await prepared()
  if(!model)throw Error('角色文件下载完成，但没有通过检查。请重新启动再试一次。')
  return model
}

// Library files (face matching, pose matching, anatomy) load when a feature
// first needs them. Fetch each one to this computer, check it against the
// hash pinned in the editor, then serve the local copy.
async function library(home){
  const {localObjects,webObjects}=await load('portable/character.mjs')
  const local=localObjects(home),folder=join(home,'PrivateAssets','Library'),pending=new Map()
  await mkdir(folder,{recursive:true})
  async function fetchOnce(path,record){
    const file=join(folder,record.sha256)
    try{
      const bytes=await readFile(file)
      if(bytes.length===record.bytes&&sha256(bytes)===record.sha256)return
    }catch{}
    const response=await fetch(site+'/'+path,{signal:AbortSignal.timeout(600000)})
    if(!response.ok)throw Error('Library download failed: HTTP '+response.status)
    const bytes=Buffer.from(await response.arrayBuffer())
    if(bytes.length!==record.bytes||sha256(bytes)!==record.sha256)throw Error('Library hash check failed for '+path)
    const partial=file+'.'+process.pid+'.part'
    await writeFile(partial,bytes)
    await rename(partial,file).catch(async error=>{await rm(partial,{force:true});if(!existsSync(file))throw error})
    console.log('Library saved '+path)
  }
  return function(path,method){
    const record=webObjects.get(path)
    if(!record)return
    if(!pending.has(path))pending.set(path,fetchOnce(path,record).finally(()=>pending.delete(path)))
    const response=pending.get(path).then(()=>local(path,method).response).catch(error=>{
      console.error(error.message)
      return new Response(null,{status:502})
    })
    return {bytes:record.bytes,response}
  }
}

const get=async(url,origin)=>{
  try{
    return await fetch(url,{headers:origin?{origin}:{},redirect:'error',signal:AbortSignal.timeout(2500)})
  }catch{return null}
}

async function listen(server,port,host='127.0.0.1'){
  server.listen(port,host)
  try{await once(server,'listening');return true}
  catch(error){
    if(error.code==='EADDRINUSE'||error.code==='EACCES')return false
    throw error
  }
}

async function editor(download){
  const {webServer}=await load('deploy/web.mjs')
  // A local build must not inherit a deployment-specific remote editor grant.
  process.env.HUMANOIT_EDITOR_ORIGIN=''
  // Companion only accepts these three local editor addresses.
  for(const port of [5848,5850,5872]){
    const server=webServer(download)
    if(!await listen(server,port))continue
    // Windows tries ::1 first for "localhost" and waits two seconds if nothing
    // answers. Serve both, and never share the port with another program.
    try{if(await listen(webServer(download),port,'::1'))return port}
    catch(error){
      if(['EADDRNOTAVAIL','EAFNOSUPPORT'].includes(error.code))return port
      throw error
    }
    server.close()
  }
  throw Error('端口 5848、5850 和 5872 都被其他程序占用，请关闭占用它们的程序后重试。')
}

async function companion(port){
  const {companionServer}=await load('companion/main.mjs')
  const server=companionServer()
  if(await listen(server,5868))return
  const status=await (await get('http://127.0.0.1:5868/v1/status','http://localhost:'+port))?.json().catch(()=>null)
  if(status?.service!=='humanoit-companion')
    throw Error('端口 5868 被其他程序占用，Companion 无法启动。请关闭占用它的程序后重试。')
  say('note','已有一个 Humanoit Companion 在运行，将直接使用它。')
}

try{
  const {humanoitPaths}=await load('services/humanoit-home.mjs')
  const home=humanoitPaths().root
  await preparePython()
  await seedModels(home)
  const {api}=await character(home)
  const port=await editor({...api,library:await library(home)})
  await companion(port)
  say('ready','http://localhost:'+port+'/editor')
}catch(error){
  say('error',String(error.message).replace(/\s+/g,' '))
  console.error(error)
  process.exit(1)
}
