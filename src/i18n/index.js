// Simplified Chinese display layer.
//
// The editor, its project files and its MCP tools keep using the original
// English names internally. This module only changes what the page shows: it
// watches the DOM and swaps known English text for the Chinese dictionary.
// An unknown string stays in English instead of breaking a control.
// The language setting in src/app/i18n turns it on and off, so the page can
// return to the original text at any time.
import dictionary from './zh-CN.json' with {type:'json'}

const {exact,patterns,heads,words}=dictionary
const lower=new Map()
for(const key of Object.keys(exact)){
  const k=key.toLowerCase()
  if(!lower.has(k))lower.set(k,exact[key])
}

// "Frame {}" becomes a regular expression. Check its longest literal first so
// ordinary misses never run hundreds of expressions.
const escape=s=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')
const rules=Object.entries(patterns).map(([key,value])=>{
  const parts=key.split('{}')
  return {
    probe:parts.reduce((a,b)=>b.length>a.length?b:a,''),
    weight:parts.join('').length,
    test:new RegExp('^'+parts.map(escape).join('(.*?)')+'$','s'),
    value
  }
}).sort((a,b)=>b.weight-a.weight)

const mac=typeof navigator!=='undefined'&&/Mac/.test(navigator.platform)
// Show the keys a Windows keyboard has: "⇧⌘S" is Ctrl+Shift+S.
const shortcuts=text=>mac?text:text.replace(/⇧⌘|⌘⇧/g,'Ctrl+Shift+').replace(/Ctrl ?\/ ?⌘|⌘ ?\/ ?Ctrl/g,'Ctrl').replace(/⌘(?= ?\+)/g,'Ctrl').replace(/⌘(?=\S)/g,'Ctrl+').replace(/⌘/g,'Ctrl')
const letters={test:text=>/[A-Za-z]{2}|⌘/.test(text)}
const cjk=/[\u3400-\u9fff]/
const cache=new Map()
const misses=new Set()

function lookup(text){
  if(Object.hasOwn(exact,text))return exact[text]
  return lower.get(text.toLowerCase())
}

// Text that Chinese readers also expect in Latin letters.
// Remove units first: one expression for both would backtrack exponentially on
// a long row of numbers and freeze the page.
const units=/mm|cm|px|fps|ms|MB|KB|GB|GLB|OBJ|FBX|DNA|ZIP|PNG|JPE?G|WebP|LOD|GPU|CPU|API|MCP|UV|RMS|RGB|hex|kPa|Pa|[msgNLRXYZK]/g
const figures=/^[\d\s.,:;×x·+\-–—/%°()²³]*$/
const keep={test:text=>figures.test(text)||figures.test(text.replace(units,''))}

// Many labels join a group and a control ("Big toe" + "Nail tilt").
const groups=[...heads].sort((a,b)=>b.length-a.length)
function compose(text,depth){
  if(text.endsWith(' value')){
    const name=translated(text.slice(0,-6),depth+1)
    return name==null?null:name+'数值'
  }
  for(const head of groups){
    if(!text.startsWith(head+' '))continue
    const rest=text.slice(head.length+1)
    const value=letters.test(rest)&&rest[0]!=='#'?translated(rest,depth+1):rest
    if(value!=null)return lookup(head)+' '+value
  }
  // Bones and raw facial controls ("index 01 half l", "mouth Lips Purse DL").
  const tokens=text.split(' ')
  if(tokens.length<2||!Object.hasOwn(words,tokens[0]))return null
  const out=[]
  let side=''
  for(let i=0;i<tokens.length;){
    if(i===tokens.length-1&&/^[lr]$/.test(tokens[i])){side=tokens[i]==='l'?'左 ':'右 ';break}
    let n=Math.min(4,tokens.length-i)
    for(;n;n--)if(Object.hasOwn(words,tokens.slice(i,i+n).join(' ')))break
    if(n){out.push(words[tokens.slice(i,i+n).join(' ')]);i+=n}
    else if(/^\d+$/.test(tokens[i]))out.push(tokens[i++])
    else return null
  }
  return side+out.join(' ')
}

function split(text,depth){
  // A list of names ("Sheer tights, Satin garter"), only when all are known.
  if(text.includes(', ')){
    const names=text.split(', ').map(name=>lookup(name)??compose(name,depth+1))
    if(names.every(name=>name!=null))return names.join('、')
  }
  // "Saved · 3 mm" and multi-sentence help reuse the dictionary piece by piece.
  for(const [cut,join] of [[/( · )/,''],[/((?<=[.!?…])\s+)/,''],[/( — |: |\n+)/,'']]){
    const parts=text.split(cut)
    if(parts.length<3)continue
    let changed=false
    const out=parts.map((part,i)=>{
      if(i%2)return cut.source.includes('\\s+')?'':part===': '?'：':part
      const value=translated(part.trim(),depth+1)
      if(value!=null&&value!==part){changed=true;return value}
      if(value==null&&!keep.test(part.trim()))loose++
      return part
    })
    if(changed)return out.join(join)
  }
}

// How many half translated sentences were used. A caller compares it to learn
// whether the text it just received still contains English.
let loose=0
function translated(text,depth=0){
  if(!text||!letters.test(text))return text
  const hit=lookup(text)
  if(hit!=null)return hit
  if(depth>4)return null
  // Raw shape modes ("local_spine_03_0") are listed as "Mode 1" of a region.
  const mode=/^local_([a-z_\d]+)_(\d+)$/.exec(text)
  if(mode){
    const region=translated(mode[1].replaceAll('_',' '),depth+1)
    return region==null?null:region+' 模式 '+(Number(mode[2])+1)
  }
  const start=loose
  let rough
  for(const rule of rules){
    if(!text.includes(rule.probe))continue
    const match=rule.test.exec(text)
    if(!match)continue
    // A name may stay in English inside a Chinese sentence. Ordinary words mean
    // that this pattern is too general for the text.
    let fits=true,partial=false
    loose=start
    const out=rule.value.replace(/\{(\d+)\}/g,(_,n)=>{
      const group=match[n]??'',inner=group.trim()
      const value=translated(inner,depth+1)
      if(value==null){
        if(/^[a-z]+(?:[ ,]|\.(?![a-z])|$)/.test(inner))fits=false
        else if(!keep.test(inner))partial=true
      }
      return value??group
    })
    partial||=loose>start
    loose=start
    if(!fits)continue
    // A more general pattern may still translate all of it.
    if(partial){rough??=out;continue}
    return out
  }
  const joined=compose(text,depth)
  if(joined!=null)return joined
  // Word groups win when they leave nothing in English.
  loose=start
  const pieces=split(text,depth),clean=loose===start
  if(pieces!=null&&(clean||rough==null))return pieces
  if(rough!=null){
    loose=start+1
    if(!depth)misses.add('~ '+text)
    return rough
  }
  const end=/^(.*[^\s])([.:…!?]|\s*×)$/s.exec(text)
  if(end){
    const value=lookup(end[1])
    if(value!=null)return value+({'.':'。',':':'：','!':'！','?':'？'}[end[2]]||end[2])
  }
  return null
}

// "33.94 in" is a length. "Step 2 in the list" is not.
const inches=/(\d) ?in(?=$|\s*[·,，、)）/×]|\s*[\u3400-\u9fff])/g

// Translate whatever the language setting is. Use zh() for text on the page.
export function chinese(source){
  if(typeof source!=='string'||!letters.test(source))return source
  const known=cache.get(source)
  if(known!==undefined)return known
  const text=source.replace(/\s+/g,' ').trim()
  const value=translated(text)
  let out=source
  if(value!=null&&value!==text){
    // Keep spaces around adjacent inline elements, as in "Read " + link.
    out=source.match(/^\s*/)[0]+value+source.match(/\s*$/)[0]
  }else if(value==null&&!cjk.test(text)&&!keep.test(text)&&!/^#|^local_|^[a-z\d]+(_[a-z\d]+)+$| (breast|glute) /.test(text))misses.add(text)
  if(cache.size>6000)cache.clear()
  out=shortcuts(out).replace(inches,'$1 英寸')
  cache.set(source,out)
  return out
}

let active=false
export const zh=text=>active?chinese(text):text

// English and Chinese words both find a control.
export const searchable=text=>text+' '+zh(text)

const attributes=['title','aria-label','placeholder','alt','aria-description','aria-valuetext','aria-roledescription','label','data-tooltip']
const skip='script,style,noscript,textarea,code,pre,[contenteditable]:not([contenteditable=false]),[translate=no]'

// The original and the displayed text of every node this module has changed.
// A live status may be replaced at any time, so an entry only counts while the
// node still shows its translation.
const texts=new WeakMap(),labels=new WeakMap()

// The text the editor itself wrote into an element.
export function sourceText(element){
  let out=''
  const walk=document.createTreeWalker(element,NodeFilter.SHOW_TEXT)
  while(walk.nextNode()){
    const node=walk.currentNode,known=texts.get(node)
    out+=known?.shown===node.nodeValue?known.source:node.nodeValue
  }
  return out
}

function textNode(node){
  const text=node.nodeValue
  if(!text||texts.get(node)?.shown===text||!letters.test(text))return
  const parent=node.parentElement
  if(!parent||parent.closest(skip))return
  const value=zh(text)
  if(value===text)return
  // An option without a value attribute uses its text as the value.
  if(parent.localName==='option'&&!parent.hasAttribute('value'))parent.setAttribute('value',parent.text)
  texts.set(node,{source:text,shown:value})
  node.nodeValue=value
}

function attribute(el,name){
  const text=el.getAttribute(name)
  if(!text||!letters.test(text))return
  let known=labels.get(el)
  if(known?.[name]?.shown===text)return
  const value=zh(text)
  if(value===text)return
  if(!known)labels.set(el,known={})
  known[name]={source:text,shown:value}
  // Stylesheets and tools can still address a control by its original label.
  if(name==='aria-label')el.setAttribute('data-label-en',text)
  el.setAttribute(name,value)
}

function tree(root){
  if(root.nodeType===3)return textNode(root)
  if(root.nodeType!==1)return
  if(root.closest('[translate=no]'))return
  const walk=document.createTreeWalker(root,NodeFilter.SHOW_ELEMENT|NodeFilter.SHOW_TEXT)
  for(let node=root;node;node=walk.nextNode()){
    if(node.nodeType===3)textNode(node)
    else for(const name of attributes)if(node.hasAttribute(name))attribute(node,name)
  }
}

function restore(root){
  const walk=document.createTreeWalker(root,NodeFilter.SHOW_ELEMENT|NodeFilter.SHOW_TEXT)
  for(let node=root;node;node=walk.nextNode()){
    const known=node.nodeType===3?texts.get(node):labels.get(node)
    if(!known)continue
    if(node.nodeType===3){
      if(node.nodeValue===known.shown)node.nodeValue=known.source
      texts.delete(node)
    }else{
      for(const name in known)if(node.getAttribute(name)===known[name].shown)node.setAttribute(name,known[name].source)
      node.removeAttribute('data-label-en')
      labels.delete(node)
    }
  }
}

let observer,wrapped=false
// Dialogs and canvas labels have no DOM to watch.
function wrap(){
  if(wrapped)return
  wrapped=true
  for(const name of ['confirm','alert','prompt']){
    const native=window[name]
    window[name]=(message,...rest)=>native.call(window,zh(message),...rest)
  }
  const draw=CanvasRenderingContext2D.prototype.fillText
  CanvasRenderingContext2D.prototype.fillText=function(text,...rest){return draw.call(this,zh(String(text)),...rest)}
  window.__humanoitMissingChinese=()=>[...misses]
}

export function showChinese(on){
  if(on===active)return
  active=on
  if(!on){
    observer.disconnect()
    restore(document.documentElement)
    return
  }
  wrap()
  observer??=new MutationObserver(records=>{
    for(const r of records){
      if(r.type==='childList')for(const node of r.addedNodes)tree(node)
      else if(r.type==='characterData')textNode(r.target)
      else if(!r.target.closest('[translate=no]'))attribute(r.target,r.attributeName)
    }
  })
  observer.observe(document,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:attributes})
  tree(document.documentElement)
}
