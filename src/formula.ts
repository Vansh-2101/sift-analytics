import { type Column, ident, numberExpr } from './model'

export function formulaSql(name:string,formula:string,columns:Column[]){
  if(!/^[\p{L}_][\p{L}\p{N}_ ]{0,47}$/u.test(name)||columns.some(c=>c.name.toLowerCase()===name.toLowerCase()))
    throw new Error('Choose a new column name with letters, numbers, or underscores.')
  const parts=(formula.match(/"[^"]+"|\d+(?:\.\d+)?|[\p{L}_][\p{L}\p{N}_ ]*|[+\-*/()]|\S/gu)??[]).map(s=>s.trim())
  if(!parts.length||parts.length>40||formula.length>240)throw new Error('Use a short calculation such as revenue - cost.')
  let pos=0
  function atom():string{
    const token=parts[pos++]
    if(token==='('){
      const inner=expression()
      if(parts[pos++]!==')')throw new Error('Close each set of parentheses.')
      return '('+inner+')'
    }
    if(token==='-')return '-('+atom()+')'
    if(/^\d+(?:\.\d+)?$/.test(token??'')&&Number.isFinite(Number(token)))return String(Number(token))
    const column=columns.find(c=>c.name.toLowerCase()===token?.replace(/^"|"$/g,'').toLowerCase()&&c.kind==='Number')
    if(!column)throw new Error('Use existing numeric columns and +, -, *, or /. Quote column names that contain punctuation.')
    return '('+numberExpr(column.name)+')'
  }
  function product(){
    let result=atom()
    while(parts[pos]==='*'||parts[pos]==='/'){
      const op=parts[pos++],right=atom()
      result='('+result+' '+op+' '+(op==='/'?'nullif('+right+',0)':right)+')'
    }
    return result
  }
  function expression(){
    let result=product()
    while(parts[pos]==='+'||parts[pos]==='-'){
      const op=parts[pos++]
      result='('+result+' '+op+' '+product()+')'
    }
    return result
  }
  const result=expression()
  if(pos!==parts.length)throw new Error('Use a calculation such as revenue - cost.')
  const clean='CASE WHEN isfinite('+result+') THEN '+result+' END'
  return 'SELECT *, CAST('+clean+' AS VARCHAR) AS '+ident(name)+' FROM dataset'
}
