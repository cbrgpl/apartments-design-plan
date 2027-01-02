/** Сценарии, привязанные к ID выбранного проекта. Исходные координаты в мм. */
export interface GuideDocument {
  /** Доступные панели для изделий. */
  sections:Record<string,string[]>
  sectionsAt:Record<string,string>
  appliances:string[]
  washer:{unit:string,vacuum:string,reach:number,shift:number}
  /** Помещения, стены и проёмы совмещённого вида. */
  terrace:{rooms:string[],walls:string[],context:string[]}
  /** Полки и светильники, используемые в тематических видах. */
  sequences:{upper:string[],luminaires:string[]}
  /** Ссылки на конкретные состояния. */
  routes:Record<string,{root?:string,focus?:string,view?:string,panel?:string,preset?:number,selected?:string}>
  /** Углы обзора, подписи и ориентиры. */
  cameras:Record<string,{name:string,a:number,b:number,title:string,description:string,pins?:string[]}[]>
  /** Ярусы и маршрут. */
  cat:{name:string,members:string[]}[]
  deck:string[]
  routeHeight:number
  catPath:number[][][]
  /** Контрольный круг на площадке и радиус выреза. */
  meal:{offset:number[],diameter:number,radius:number,support:string}
  /** Места подключения и точки высот в нише у входа. */
  entryPoints:{id:string,edge:string}[]
  /** Источники контрольных размеров кухонных модулей. */
  kitchen:{row:string[],sink:string,hob:string,ovenShelf:string,microwaveShelf:string,columnBottom:string,upper:string,duct:string,table:string}
  /** Наборы высот и горизонтальных сечений. */
  levels:(string|number)[][]
  slices:(string|number)[][]
  /** Группы подсветки и рабочая поверхность. */
  lightRefs:string[]
  taskSurface:string
  lighting:Record<string,number[]>
  /** Условное наполнение. */
  storage:Record<string,(string|number)[]>
  shoePositions:string[]
  shoePlaces06:{name:string,clear:number[],across?:boolean}[]
  entryLoftBins06:number[][]
  /** Выезд робота и зона прохода. */
  robot:{unit:string,room:string,exit:string,turn:number,bend:number,goal:number,mat:string}
  portal:{platform:string,door:string,hall:string}
  /** Эскиз сети и исходные отметки. */
  bath:{
    room:string,riser:string,toiletUnit:string,shower:string,basin:string,toilet:string,water:string,tray:string,
    /** Короб за унитазом и условная толщина обшивки, мм. */
    chase:string,lining:number,
    bend:number,side:number,cut:number,diameters:number[],slopes:number[],inlet:number,offset:number,
    supplies:number[][][],access:string[]
  }
}

export interface MeasureContext {
  bounds:(id:string)=>{min:number[],max:number[]}
  dims:(id:string)=>number[]
  travel:(id:string)=>number|undefined
  plumbing:(position:number)=>{height:number,gaps:number[],pipes:{diameter:number,run:number,fall:number,points:number[][]}[]}
}
export interface Guides extends GuideDocument {
  presentation:{
    metrics:(ctx:MeasureContext,sheet:string,en:boolean)=>string[]
    storageUnit:string,loftUnit:string,levelsUnit:string,dock:string,section:string
    unfolded:{study:string,model:string,screen:string,line:number,centers:number[]}
    terraceDoor:string,balcony:string,upperSlice:number,washerAxis:number
    levelsMeal:number,plumbingSources:string[],riserName:string,drainLabel:string
    plumbingViews:('top'|'right'|'front'|'iso')[],plumbingHeights:number[],plumbingTitles:string[]
    limits:number[][],drainTitles:string[],inletTitle:string,toiletTitle:string
    platformNote:string,robotNote:string,robotRoute:string
  }
}
