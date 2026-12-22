import { type Profile, type Request, type Row, fmt, label } from './model'
import { resolveFilter, type Query } from './question-plan'
import { filterName, withFilters, type Filter } from './scope'
import { formulaSql } from './formula'
import { run } from './engine'

type CleanAction=Extract<Request,{type:'clean'}>['action']
export type AssistantAction =
  | {kind:'scope';filters:Filter[];title:string}
  | {kind:'clean';action:CleanAction;title:string}
  | {kind:'derive';name:string;formula:string;title:string}
  | {kind:'pin';title:string}
  | {kind:'board';title:string}

export type Proposal={action?:AssistantAction; text:string; sql?:string; method?:string; rows?:Row[]}
const edits:[RegExp,CleanAction,string][]=[
  [/^(?:remove|drop|delete) (?:exact )?(?:duplicates|duplicate rows)$/i,'dedupe','Remove duplicate rows'],
  [/^(?:trim|strip) (?:whitespace|spaces)$/i,'trim','Trim whitespace'],
  [/^(?:drop|remove|delete) (?:blank|empty) rows$/i,'empty','Remove blank rows'],
  [/^(?:standardize|standardise|normalize) dates$/i,'dates','Standardize dates'],
  [/^undo(?: last)? (?:cleaning|change|data change)$/i,'undo','Undo last data change'],
]

export async function propose(prompt:string,profile:Profile|undefined,query:Query,hasPin:boolean):Promise<Proposal|undefined>{
  const text=prompt.trim().replace(/^please\s+/i,'').replace(/[?.!]+$/,'')
  if(/^(?:pin|save) (?:this|it|this chart|this answer)(?: to (?:my|the) board)?$/i.test(text)){
    return hasPin?{action:{kind:'pin',title:'Pin to board'},text:'Save a snapshot of the selected chart or most recent answer to your board.'}:{text:'Open a chart or ask a question first, then say “pin this”.'}
  }
  const dashboard=/^(?:make|build|create) (?:a |the )?dashboard(?: for (.+))?$/i.exec(text)
  if(dashboard){
    if(!profile?.findings.length)return {text:'Open a dataset with findings before building a dashboard.'}
    return {action:{kind:'board',title:'Add dashboard to board'},text:'Add up to four current findings to the board, with their charts and source SQL.'}
  }
  const reset=/^(?:clear|remove|reset) (?:all )?filters$/i.test(text)
  const filter=/^filter\s+(?:(.+?)\s+(?:to|=)\s*|to\s+)(.+)$/i.exec(text)
  const edit=edits.find(([pattern])=>pattern.test(text))
  const derive=/^(?:add|create) (?:a )?(.+?) column\s*=\s*(.+)$/i.exec(text)??/^(?:add|create) (?:a )?column\s+(.+?)\s*=\s*(.+)$/i.exec(text)
  if(!(reset||filter||edit||derive))return
  if(!profile)return {text:'Open a spreadsheet before applying an action.'}
  if(reset){
    if(!profile.filters.length)return {text:'There are no active filters to clear.'}
    return {action:{kind:'scope',filters:[],title:'Clear all filters'},text:'Restore the full working dataset.'}
  }
  if(filter){
    const candidate=await resolveFilter({field:filter[1],literal:filter[2].trim().replace(/^["']|["']$/g,'')},profile,query)
    return {action:{kind:'scope',filters:withFilters(profile.filters,[candidate]),title:'Apply filter'},text:'Filter the workspace to '+label(candidate.column)+' = '+filterName(candidate)+'. Charts and queries will use this scope.'}
  }
  if(profile.filters.length)return {text:'Clear the active filters before making a source edit. The file stays unchanged until you confirm.'}
  if(derive){
    const name=derive[1].trim(),formula=derive[2].trim()
    return {action:{kind:'derive',title:'Add '+name,name,formula},text:'Add '+name+' to the working dataset. Empty inputs and division by zero produce blank values.',sql:formulaSql(name,formula,profile.columns),method:'This is a local, undoable calculation.'}
  }
  if(!edit)return
  const [,action,title]=edit
  if(action==='undo')return {action:{kind:'clean',action,title},text:'Restore the working dataset before its most recent cleaning step or calculated column.'}
  const preview=await run<{count:number;sql:string;rows:Row[]}>({type:'clean',action,preview:true})
  if(!preview.count)return {text:'This check found no affected rows.'}
  return {action:{kind:'clean',action,title},text:title+' would affect '+fmt(Number(preview.count),0)+(Number(preview.count)===1?' row.':' rows.')+' Review the preview and confirm to update the working dataset.',rows:preview.rows,sql:preview.sql,method:'The source file stays unchanged. The working dataset can be restored with Undo.'}
}
