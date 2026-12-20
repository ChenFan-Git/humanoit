// The Chinese edition shows its own, larger dictionary through src/i18n, which
// also covers dialogs, canvas labels and messages from the local services.
// This file keeps the interface of the original editor: the language setting,
// ?lang= links and the original text behind a translated label.
import {useLocale} from './engine.js'
import {loadLocale,preferredLocale} from './locales.js'
import {pref} from '../preferences.js'
import {chinese,showChinese,sourceText} from '../../i18n/index.js'
import './locale.css'

export {sourceText}
let language

function apply(definition){
  const zh=definition.id==='zh-CN'
  useLocale(zh?{...definition,translate:chinese}:definition)
  language=definition.id
  document.documentElement.lang=definition.id
  showChinese(zh)
}
export async function initLocale(){
  const requested=new URLSearchParams(location.search).get('lang')
  // This edition starts in Chinese until another language is chosen.
  apply(await loadLocale(preferredLocale(requested,pref('language'),'zh-CN')))
}
export function currentLanguage(){return language}
export function applyLanguage(definition){
  apply(definition)
  // A saved choice must win over a stale ?lang= link on the next reload.
  const url=new URL(location.href)
  if(url.searchParams.has('lang')){
    url.searchParams.delete('lang')
    history.replaceState(history.state,'',url)
  }
}
