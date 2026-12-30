/** Число или строка на языке параметрических выражений. */
export type Expr = number | string

/** Лексические категории. Знак числа распознаётся отдельно от его модуля. */
export type TokenKind = 'number' | 'reference' | 'identifier' | 'operator'
  | 'leftParen' | 'rightParen' | 'comma' | 'eof'

/** Лексема с позицией в исходной строке. */
export interface Token {
  /** Категория лексемы. */
  kind: TokenKind
  /** Фрагмент без окружающих пробелов. */
  text: string
  /** Индекс первого символа в UTF-16, начиная с нуля. */
  start: number
  /** Позиция сразу за лексемой. */
  end: number
}

/** Причина ошибки, независимая от текста сообщения. */
export type ExpressionErrorCode = 'syntax' | 'limit' | 'invalidName' | 'unknownReference'
  | 'cycle' | 'unknownFunction' | 'arity' | 'divisionByZero' | 'nonFinite'

/** Диагностика одного выражения. Диапазон относится к строке внутри поля JSON. */
export class ExpressionError extends Error {
  /** Машиночитаемая причина. */
  readonly code: ExpressionErrorCode
  /** Путь к полю либо пустая строка для отдельной формулы. */
  readonly path: string
  /** Начало ошибочного фрагмента. */
  readonly start: number
  /** Правая граница, не включённая в диапазон. */
  readonly end: number

  constructor(code:ExpressionErrorCode, message:string, path:string, span={start:0,end:0}){
    super((path||'Выражение')+' ['+span.start+', '+span.end+'): '+message)
    this.name='ExpressionError'
    this.code=code
    this.path=path
    this.start=span.start
    this.end=span.end
  }
}

export const validName=/^[A-Za-z_][A-Za-z_0-9]*$/
const punctuation:Record<string,TokenKind>={'(':'leftParen',')':'rightParen',',':'comma'}

/** Разбивает строку слева направо. Пробелы пропускаются, последний токен всегда eof. */
export function tokenizeExpression(source:string,path=''):Token[]{
  if(typeof source!=='string')throw new ExpressionError('syntax','Ожидалась строка выражения',path)
  if(source.length>4096)throw new ExpressionError('limit','Выражение длиннее 4096 символов',path)
  const pattern=/[ \t\r\n]+|\d+(?:\.\d+)?(?:[eE][+-]?\d+)?|\$?[A-Za-z_][A-Za-z_0-9]*|[-+*/(),]/y
  const tokens:Token[]=[]
  while(pattern.lastIndex<source.length){
    const start=pattern.lastIndex
    const text=pattern.exec(source)?.[0]
    if(!text)throw new ExpressionError('syntax','Неожиданный символ '+source[start],path,{start,end:start+1})
    if(!text.trim())continue
    const kind=text.startsWith('$')?'reference':validName.test(text)?'identifier':
      /\d/.test(text[0])?'number':punctuation[text]??'operator'
    tokens.push({kind,text,start,end:pattern.lastIndex})
  }
  tokens.push({kind:'eof',text:'',start:source.length,end:source.length})
  return tokens
}
