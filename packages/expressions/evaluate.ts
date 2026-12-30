import {parseExpression,parseTokens,type ExpressionNode} from './parser.ts'
import {ExpressionError,tokenizeExpression,validName,type Expr,type Token} from './tokens.ts'

const functions:Record<string,(...args:number[])=>number>={
  min:Math.min,max:Math.max,abs:Math.abs,round:Math.round,floor:Math.floor,ceil:Math.ceil,sqrt:Math.sqrt
}

function finite(value:number,path:string,token?:Token){
  if(!Number.isFinite(value))throw new ExpressionError('nonFinite','Нужно конечное число',path,token)
  return value
}

/** Поиск значения по имени без префикса $. */
type Lookup=(name:string)=>number|undefined

function evaluate(node:ExpressionNode,lookup:Lookup,path:string,depth:number):number{
  const {token}=node
  if(depth>128)throw new ExpressionError('limit','Превышена глубина вычисления',path,token)
  const child=(operand:ExpressionNode)=>evaluate(operand,lookup,path,depth+1)
  switch(node.kind){
    case 'number':return finite(node.value,path,token)
    case 'reference':{
      const value=lookup(node.name)
      if(value===undefined)throw new ExpressionError('unknownReference','Неизвестная ссылка: '+token.text,path,token)
      return finite(value,path,token)
    }
    case 'unary':return token.text==='-'?-child(node.operand):child(node.operand)
    case 'binary':{
      const a=child(node.left),b=child(node.right)
      switch(token.text){
        case '+':return finite(a+b,path,token)
        case '-':return finite(a-b,path,token)
        case '*':return finite(a*b,path,token)
        case '/':
          if(b===0)throw new ExpressionError('divisionByZero','Деление на ноль',path,token)
          return finite(a/b,path,token)
        default:throw new ExpressionError('syntax','Неизвестная операция',path,token)
      }
    }
    case 'call':{
      const name=token.text
      if(!Object.hasOwn(functions,name))throw new ExpressionError('unknownFunction','Неизвестная функция '+name,path,token)
      const count=name==='min'||name==='max'?2:1
      if(node.args.length!==count)throw new ExpressionError('arity',name+' ожидает аргументов: '+count,path,token)
      return finite(functions[name](...node.args.map(child)),path,token)
    }
  }
}

/** Вычисляет отдельную формулу или разобранное дерево с заданными значениями ссылок. */
export function evaluateExpression(expression:Expr|ExpressionNode,values:Readonly<Record<string,number>>={}){
  if(typeof expression==='number')return finite(expression,'')
  const node=typeof expression==='string'?parseExpression(expression):expression
  return evaluate(node,name=>Object.hasOwn(values,name)?values[name]:undefined,'',0)
}

/** Одно окружение на расчёт документа. Внешние значения могут заменять только параметры. */
export function calculator(parameters:Record<string,number>,formulas:Record<string,Expr>,overrides:Record<string,number>={}){
  const values=new Map<string,number>()
  for(const name of Object.keys(overrides)){
    if(!Object.hasOwn(parameters,name))throw new ExpressionError('unknownReference','Неизвестный параметр: '+name,'overrides')
  }
  for(const [name,value] of Object.entries(parameters)){
    if(!validName.test(name)||Object.hasOwn(formulas,name))
      throw new ExpressionError('invalidName','Недопустимое или повторное имя: '+name,'parameters')
    values.set(name,finite(Object.hasOwn(overrides,name)?overrides[name]:value,'parameters.'+name))
  }
  const lookup=(name:string)=>values.get(name)
  function calculate(expr:Expr,path:string,external?:Lookup){
    if(typeof expr==='number')return finite(expr,path)
    return evaluate(parseExpression(expr,path),external?name=>lookup(name)??external(name):lookup,path,0)
  }

  // Обходим граф ссылок отдельно от дерева операторов. Длинные цепочки формул
  // не расходуют стек вызовов и не зависят от порядка записей в JSON.
  const visiting=new Set<string>()
  const stack:{name:string;node:ExpressionNode;refs:Token[]}[]=[]
  function enter(name:string){
    const expr=formulas[name],path='formulas.'+name
    if(typeof expr==='number'){
      values.set(name,finite(expr,path))
      return
    }
    const tokens=tokenizeExpression(expr,path)
    const node=parseTokens(tokens,path)
    visiting.add(name)
    stack.push({name,node,refs:tokens.filter(t=>t.kind==='reference').reverse()})
  }
  for(const name of Object.keys(formulas)){
    if(!validName.test(name))throw new ExpressionError('invalidName','Недопустимое имя: '+name,'formulas')
    if(values.has(name))continue
    enter(name)
    while(stack.length){
      const frame=stack[stack.length-1]
      const path='formulas.'+frame.name
      const ref=frame.refs.pop()
      if(!ref){
        values.set(frame.name,evaluate(frame.node,lookup,path,0))
        visiting.delete(frame.name)
        stack.pop()
        continue
      }
      const dependency=ref.text.slice(1)
      if(values.has(dependency))continue
      if(!Object.hasOwn(formulas,dependency))throw new ExpressionError('unknownReference','Неизвестная ссылка: '+ref.text,path,ref)
      if(visiting.has(dependency)){
        const chain=[...visiting,dependency].join(' → ')
        throw new ExpressionError('cycle','Циклическая формула: '+chain,path,ref)
      }
      enter(dependency)
    }
  }
  return {calculate,values:Object.fromEntries(values)}
}
