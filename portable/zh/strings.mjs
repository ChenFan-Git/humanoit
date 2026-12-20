// Exact replacement of string literals, applied only while building the
// Chinese edition. The source stays in English, so a changed or missing
// original stops the build instead of shipping a half translated message.
import {readFileSync} from 'node:fs'
import {parse} from 'acorn'

const table=JSON.parse(readFileSync(new URL('strings.json',import.meta.url),'utf8'))
export const messages=new Map(table.messages)
const local=new Map(Object.entries(table.files).map(([file,list])=>[file,new Map(list)]))
const template=text=>text.replace(/[\\`]|\$\{/g,'\\$&')

export function translateStrings(code,file='',used=new Set()){
  const own=local.get(file),edits=[]
  // Export notes come from feature code, where only their own list applies.
  const shared=!file||/^(mcp|src\/(automation|wizard|platform\/web))\//.test(file)
  const find=text=>own?.get(text)??(shared?messages.get(text):undefined)
  const visit=(node,key)=>{
    if(!node||typeof node!=='object')return
    if(Array.isArray(node)){for(const item of node)visit(item);return}
    if(/^(Import|Export(All|Named))Declaration$/.test(node.type)&&node.source){visit(node.declaration);return}
    if(node.type==='Literal'&&typeof node.value==='string'&&key!=='key'){
      const text=find(node.value)
      if(text!=null){used.add(node.value);edits.push([node.start,node.end,JSON.stringify(text)])}
    }
    if(node.type==='TemplateElement'){
      const text=find(node.value.cooked)
      if(text!=null){used.add(node.value.cooked);edits.push([node.start,node.end,template(text)])}
    }
    for(const name in node)if(name!=='type'&&node[name]&&typeof node[name]==='object')visit(node[name],name)
  }
  visit(parse(code,{ecmaVersion:'latest',sourceType:'module'}))
  for(const [start,end,text] of edits.sort((a,b)=>b[0]-a[0]))code=code.slice(0,start)+text+code.slice(end)
  return code
}

// Vite: messages of the assistant, the wizard, the copied instructions and
// the notes inside exported archives.
// Prompts for image models stay in English because they steer the result.
// Workers are bundled separately and hold only some of the files.
export function chineseMessages({complete=true}={}){
  const used=new Set()
  return {
    name:'humanoit-zh-messages',enforce:'pre',
    transform(code,id){
      const file=id.split('?')[0].replaceAll('\\','/').match(/\/(src\/.+\.js)$/)?.[1]
      if(!file||id.includes('/node_modules/')||file==='src/wizard/generation.js')return
      if(!/^src\/(automation|wizard)\/[^/]+$/.test(file)&&!local.has(file)&&file!=='src/platform/web/install-instructions.js')return
      return {code:translateStrings(code,file,used),map:null}
    },
    buildEnd(error){
      if(error||!complete||this.meta.watchMode)return
      const server=new Set(table.server)
      const missing=[...messages.keys(),...[...local].flatMap(([file,map])=>file.startsWith('src/')?[...map.keys()]:[])].filter(text=>!used.has(text)&&!server.has(text))
      if(missing.length)this.error('No longer in the source:\n'+missing.join('\n'))
    }
  }
}
export const serverMessages=[...table.server,...local.get('mcp/server.mjs').keys()]
