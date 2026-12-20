// Entry point of the portable Chinese edition. The EXE starts this file with
// the bundled Node.js. It serves the static editor and starts Companion in
// the same process, on loopback only. Lines starting with "@" are read by the EXE.
import {constants,copyFileSync,existsSync,mkdirSync,mkdtempSync,readdirSync,readFileSync,realpathSync,renameSync,rmSync} from 'node:fs'
import {once} from 'node:events'
import {dirname,join} from 'node:path'
import {fileURLToPath,pathToFileURL} from 'node:url'

// The web server compares real paths, so a short (8.3) or linked path to this
// folder must be resolved before any module is loaded from it.
const root=realpathSync.native(dirname(dirname(fileURLToPath(import.meta.url))))
process.chdir(root)
const load=name=>import(pathToFileURL(join(root,name)))
const say=(kind,text)=>process.stdout.write('@'+kind+' '+text+'\n')

// Converting the character files needs NumPy and SciPy. Use the bundled copy
// so a first run does not depend on GitHub or PyPI. Windows cannot load modules
// whose full path reaches 260 characters, so a deeply nested folder runs
// Python from a copy in the data folder instead.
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

// The two Apache 2.0 landmark models normally come from a Google address that
// is unreachable on many networks. Companion still checks their pinned hashes.
async function seedModels(){
  const {companionPaths}=await load('services/humanoit-home.mjs')
  if(process.env.HUMANOIT_PACKAGES_ROOT)return
  const target=companionPaths().root
  for(const name of ['face.task','pose.task']){
    const source=join(root,'models',name),file=join(target,name),partial=file+'.'+process.pid+'.part'
    if(!existsSync(source)||existsSync(file))continue
    try{
      mkdirSync(target,{recursive:true})
      copyFileSync(source,partial,constants.COPYFILE_EXCL)
      renameSync(partial,file)
    }catch(error){
      rmSync(partial,{force:true})
      console.error('Landmark model not prepared: '+error.message)
    }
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

async function editor(){
  const {webServer}=await load('deploy/web.mjs')
  // Companion only accepts these three local editor addresses.
  for(const port of [5848,5850,5872]){
    const server=webServer()
    if(!await listen(server,port))continue
    // Windows tries ::1 first for "localhost" and waits two seconds if nothing
    // answers. Serve both, and never share the port with another program.
    try{if(await listen(webServer(),port,'::1'))return port}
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
  await preparePython()
  await seedModels()
  const port=await editor()
  await companion(port)
  const {fetchImages,missingImages}=await load('portable/images.mjs')
  const missing=missingImages(root)
  let images
  if(missing.length){
    say('note','首次启动：正在从原作者网站下载界面图片（约 4 MB，只需一次）…')
    // Do not hold the editor back on a slow network. It works without them.
    images=fetchImages(root,missing)
    await Promise.race([images,new Promise(done=>setTimeout(done,20000).unref())])
  }
  say('ready','http://localhost:'+port+'/')
  images?.then(failed=>{
    if(failed)say('note','有 '+failed+' 张界面图片没有下载成功，编辑器仍可正常使用。确认网络能访问 humanoit.dev 后重新启动，会自动补上。')
  })
}catch(error){
  say('error',String(error.message).replace(/\s+/g,' '))
  console.error(error)
  process.exit(1)
}

// The EXE keeps this pipe open. If it goes away for any reason, stop as well.
if(process.argv.includes('--attached')){
  process.stdin.resume()
  process.stdin.on('end',()=>process.exit(0))
  process.stdin.on('error',()=>process.exit(0))
}
