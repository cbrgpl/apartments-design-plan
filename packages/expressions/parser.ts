import {ExpressionError,tokenizeExpression,type Token} from './tokens.ts'

/** Общие данные узлов синтаксического дерева. */
interface NodeBase {
  /** Число, ссылка, имя функции либо знак операции. */
  token:Token
}

/** Дерево выражения с исходной лексемой в каждом узле. */
export type ExpressionNode = NodeBase & (
  | {
      /** Числовой литерал. */
      kind:'number'
      /** Значение литерала. */
      value:number
    }
  | {
      /** Ссылка на параметр или формулу. */
      kind:'reference'
      /** Имя без знака $. */
      name:string
    }
  | {
      /** Унарный знак. */
      kind:'unary'
      /** Выражение после знака. */
      operand:ExpressionNode
    }
  | {
      /** Бинарная операция. */
      kind:'binary'
      /** Левый операнд. */
      left:ExpressionNode
      /** Правый операнд. */
      right:ExpressionNode
    }
  | {
      /** Вызов функции. */
      kind:'call'
      /** Аргументы в порядке записи. */
      args:ExpressionNode[]
    }
)

/** Разбирает всю строку с учётом приоритета операций. Скобки задают форму дерева. */
export function parseExpression(source:string,path=''):ExpressionNode{
  return parseTokens(tokenizeExpression(source,path),path)
}

export function parseTokens(tokens:Token[],path:string){
  let index=0
  const peek=()=>tokens[index]
  function close(){
    if(peek().kind!=='rightParen')throw new ExpressionError('syntax','Ожидалась закрывающая скобка',path,peek())
    index++
  }
  function primary(depth:number):ExpressionNode{
    if(depth>128)throw new ExpressionError('limit','Слишком глубокая вложенность',path,peek())
    const token=tokens[index++]
    if(token.kind==='number'){
      const value=Number(token.text)
      if(!Number.isFinite(value))throw new ExpressionError('nonFinite','Слишком большое число',path,token)
      return {kind:'number',token,value}
    }
    if(token.kind==='reference')return {kind:'reference',token,name:token.text.slice(1)}
    if(token.text==='+'||token.text==='-')return {kind:'unary',token,operand:primary(depth+1)}
    if(token.kind==='leftParen'){
      const inner=sum(depth+1)
      close()
      return inner
    }
    if(token.kind==='identifier'){
      if(peek().kind!=='leftParen')throw new ExpressionError('syntax','Перед именем параметра нужен знак $',path,token)
      index++
      const args:ExpressionNode[]=[]
      if(peek().kind!=='rightParen'){
        args.push(sum(depth+1))
        while(peek().kind==='comma'){
          index++
          args.push(sum(depth+1))
        }
      }
      close()
      return {kind:'call',token,args}
    }
    throw new ExpressionError('syntax','Ожидалось число, ссылка, функция или скобка',path,token)
  }
  function product(depth:number){
    let left=primary(depth)
    while(peek().text==='*'||peek().text==='/'){
      const token=tokens[index++]
      left={kind:'binary',token,left,right:primary(depth)}
    }
    return left
  }
  function sum(depth:number){
    let left=product(depth)
    while(peek().text==='+'||peek().text==='-'){
      const token=tokens[index++]
      left={kind:'binary',token,left,right:product(depth)}
    }
    return left
  }
  const node=sum(0)
  if(peek().kind!=='eof')throw new ExpressionError('syntax','Лишняя лексема '+peek().text,path,peek())
  return node
}
