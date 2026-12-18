// A deliberately small Azure job-condition interpreter. The input is parsed
// as data, never passed to a JS evaluator, shell, YAML loader or Azure service.
const signatures={
  and:[2,Infinity,'boolean'],or:[2,Infinity,'boolean'],not:[1,1,'boolean'],
  eq:[2,2,'same'],ne:[2,2,'same'],in:[2,Infinity,'same'],notin:[2,Infinity,'same'],
  startswith:[2,2,'string'],endswith:[2,2,'string'],contains:[2,2,'string'],
  succeeded:[0,0],failed:[0,0],canceled:[0,0],succeededorfailed:[0,0],always:[0,0]
}
const fields={'build.sourcebranch':'branch','build.reason':'reason'}

export function compile(text) {
  let index=0
  function fail(message,position=index) {
    const error=new SyntaxError(message)
    error.column=position+1
    throw error
  }
  if(text.length>800) fail('Keep the condition under 801 characters.',800)
  const space=()=>{while(/\s/.test(text[index]||'')) index++}
  function eat(re) {
    space()
    const match=re.exec(text.slice(index))
    if(!match) return ''
    index+=match[0].length
    return match[0]
  }
  function literal() {
    space()
    if(text[index]!=="'") fail('Put strings in single quotes. Use two single quotes for an apostrophe.')
    index++
    let value=''
    while(index<text.length) {
      const current=text[index++]
      if(current!=="'") value+=current
      else if(text[index]==="'") {index++;value+="'"}
      else return value
    }
    fail('Close the string with a single quote.')
  }
  function parse(depth=0) {
    space()
    const start=index
    if(depth>18) fail('Split this expression into fewer nested functions.')
    const node=(type,props)=>({type,text:text.slice(start,index),start,...props})
    if(text[index]==="'") return node('string',{literal:literal()})
    if(text[index]==='"') fail('Use single quotes inside an Azure expression.')
    if(text[index]==='$') fail('Enter the condition directly. Leave out expression and macro wrappers.')
    const name=eat(/^[a-z][a-z0-9.]*/i).toLowerCase()
    if(!name) fail('Enter a function, variable, true, false or a single-quoted string.')
    if(name==='true'||name==='false') return node('boolean',{literal:name==='true'})
    if(name==='variables') {
      if(!eat(/^\[/)) fail("Use brackets for dotted variable names, as in variables['Build.Reason'].")
      const key=literal().toLowerCase()
      if(!Object.hasOwn(fields,key)) fail('This exercise provides Build.SourceBranch and Build.Reason.',start)
      if(!eat(/^\]/)) fail('Close the variable reference with ].')
      return node('string',{field:fields[key]})
    }
    if(name==='dependencies.verify.result') return node('string',{field:'status'})
    if(!Object.hasOwn(signatures,name)) fail('Unknown name in this exercise. Check the function list or use dependencies.Verify.result.',start)
    if(!eat(/^\(/)) fail('Add parentheses to call the function.')
    const args=[]
    if(!eat(/^\)/)) {
      do {args.push(parse(depth+1))} while(eat(/^,/))
      if(!eat(/^\)/)) fail('Separate arguments with commas, then close the function with ).')
    }
    const [min,max,t]=signatures[name]
    if(args.length<min||args.length>max)
      fail(name+'() needs '+(min===max?min:'at least '+min)+' argument'+(min===1?'':'s')+' here.',start)
    const type=t==='same'?args[0].type:t
    const bad=args.find(a=>a.type!==type)
    if(bad) fail(type==='boolean'?'Use a true or false test here. To compare strings, try eq().':'Use a string or a variable here. This exercise compares values of the same type.',bad.start)
    return node('boolean',{name,args})
  }
  if(eat(/^condition\s*:/i)) eat(/^>-?/)
  const tree=parse()
  space()
  if(index<text.length) fail('Unexpected text. Enter one expression, with no trailing comma or comment.')
  if(tree.type!=='boolean') fail('A condition must return true or false here. Try a comparison.',tree.start)
  return tree
}

function run(tree,data,steps) {
  const lower=x=>typeof x==='string'?x.toLowerCase():x
  function visit(node) {
    const value=compute(node)
    if(steps) steps.push({text:node.text,value})
    return value
  }
  function compute(node) {
    if(node.field) return data[node.field]
    if('literal' in node) return node.literal
    const {name,args}=node
    const ok=['Succeeded','SucceededWithIssues'].includes(data.status)
    const cancel=data.canceled||data.status==='Canceled'
    const skip=i=>{if(steps) for(const n of args.slice(i)) steps.push({text:n.text,skipped:true})}
    switch(name) {
      case 'succeeded':return ok&&!cancel
      case 'succeededorfailed':return !cancel&&(ok||data.status==='Failed')
      case 'failed':return data.status==='Failed'
      case 'canceled':return cancel
      case 'always':return true
      case 'not':return !visit(args[0])
      case 'or':
      case 'and':{
        const stop=name==='or'
        for(let i=0;i<args.length;i++) if(visit(args[i])===stop) {skip(i+1);return stop}
        return !stop
      }
    }
    const a=lower(visit(args[0]))
    if(name==='in'||name==='notin') {
      for(let i=1;i<args.length;i++) if(a===lower(visit(args[i]))) {skip(i+1);return name==='in'}
      return name==='notin'
    }
    const b=lower(visit(args[1]))
    switch(name) {
      case 'eq':return a===b
      case 'ne':return a!==b
      case 'startswith':return a.startsWith(b)
      case 'endswith':return a.endsWith(b)
      case 'contains':return a.includes(b)
    }
  }
  return visit(tree)
}

export const evaluate=(tree,data)=>run(tree,data)
export function explain(tree,data) {
  const steps=[]
  return {value:run(tree,data,steps),steps}
}
