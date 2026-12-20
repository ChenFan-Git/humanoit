// The MIT License of Humanoit does not cover its artwork, so the package
// leaves the interface images out. The first start fetches the very same files
// from the original author's website, or from the original repository at the
// commit this edition is based on. Every file must match its pinned hash.
import {createHash} from 'node:crypto'
import {existsSync,mkdirSync,readFileSync,renameSync,rmSync,writeFileSync} from 'node:fs'
import {dirname,join} from 'node:path'

const hosts=['https://humanoit.dev/','https://raw.githubusercontent.com/azakhary/humanoit/29ef3b4d429ff6211194d36fe369158e784d0e1c/public/']

// Companion reads the hair busts from its own folder.
const places=path=>['output/web/'+path,...(path.startsWith('hair-bust/')?['public/'+path]:[])]

export function missingImages(root){
  const {files}=JSON.parse(readFileSync(join(root,'portable/images.json'),'utf8'))
  return files.filter(({path})=>places(path).some(place=>!existsSync(join(root,place))))
}

// Give up on an address that has only failed, so a blocked network does not
// wait for every single image.
const strikes=new Map(hosts.map(host=>[host,0]))

async function download({path,bytes,sha256}){
  let failure=Error(path+': no connection')
  for(const host of hosts){
    if(strikes.get(host)>=3)continue
    try{
      const response=await fetch(host+path,{redirect:'error',signal:AbortSignal.timeout(20000)})
      if(!response.ok)throw Error('HTTP '+response.status)
      const data=Buffer.from(await response.arrayBuffer())
      if(data.length!==bytes||createHash('sha256').update(data).digest('hex')!==sha256)throw Error('unexpected contents')
      strikes.set(host,-Infinity)
      return data
    }catch(error){strikes.set(host,strikes.get(host)+1);failure=Error(path+': '+(error.cause?.code??error.message))}
  }
  throw failure
}

// Resolves to the number of images that are still missing.
export async function fetchImages(root,images){
  const queue=[...images]
  let failed=0
  await Promise.all(Array.from({length:6},async()=>{
    for(let image;(image=queue.shift());){
      try{
        const data=await download(image)
        for(const place of places(image.path)){
          const file=join(root,place),partial=file+'.'+process.pid+'.part'
          mkdirSync(dirname(file),{recursive:true})
          try{writeFileSync(partial,data);renameSync(partial,file)}
          finally{rmSync(partial,{force:true})}
        }
      }catch(error){
        failed++
        console.error('Interface image not prepared: '+error.message)
      }
    }
  }))
  return failed
}
