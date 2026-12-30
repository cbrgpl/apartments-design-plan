import type {Expr} from '@apartments/expressions'

/** Координаты на плане в миллиметрах. */
export type Point = [
  /** Вправо от начала координат. */
  x: Expr,
  /** Вниз по плану. */
  y: Expr
]

/** Именованная сущность проекта. */
export interface Entity {
  /** Устойчивый идентификатор, уникальный во всём плане. */
  id: string
  /** Отображаемое название. */
  name: string
}

/** Опорная точка для совместного изменения смежных контуров. */
export interface Vertex {
  /** Уникальный идентификатор точки. */
  id: string
  /** Положение в системе этажа. */
  at: Point
}

/** Помещение с собственными отметками чистового пола и потолка. */
export interface Room extends Entity {
  /** Предпочтительное положение подписи на плане, мм. */
  labelAt?:Point
  /** Ссылки на вершины внутреннего контура по обходу, без повторения первой. */
  outline: [string, string, string, ...string[]]
  /** Отметка пола относительно нуля этажа. */
  floor: Expr
  /** Отметка потолка относительно нуля этажа. */
  ceiling: Expr
}

/** Прямая стена, заданная направленной осью. */
export interface Wall extends Entity {
  /** Ссылка на начало оси. */
  startRef: string
  /** Ссылка на конец оси. */
  endRef: string
  /** Полная толщина симметрично оси. */
  thickness: Expr
  /** Нижняя отметка. */
  bottom: Expr
  /** Высота стены. */
  height: Expr
  /** Ключ материала в каталоге проекта. */
  materialRef?: string
  /** Несущая функция, отсутствие означает, что она неизвестна. */
  loadBearing?: boolean
}

/** Сквозной прямоугольный проём. */
export interface Opening extends Entity {
  /** Навеска двери по ходу оси стены. Без сведений о полотне дуга не строится. */
  swing?:{hinge:'start'|'end',side:'left'|'right'}
  /** Назначение проёма. */
  kind: 'window' | 'door' | 'passage'
  /** Ссылка на стену. */
  wallRef: string
  /** Расстояние от начала оси до ближайшего края проёма. */
  offset: Expr
  /** Размер вдоль оси. */
  width: Expr
  /** Нижняя отметка относительно нуля этажа. */
  bottom: Expr
  /** Размер по вертикали. */
  height: Expr
}

/** Свободное положение объекта на этаже. */
export interface FreeAnchor {
  /** Способ привязки. */
  kind: 'free'
  /** Горизонтальные координаты опорной точки. */
  at: Point
  /** Поворот по часовой стрелке в градусах от направления +X. */
  rotation: Expr
}

/** Привязка к одной из граней стены. */
export interface WallAnchor {
  /** Способ привязки. */
  kind: 'wall'
  /** Ссылка на стену. */
  wallRef: string
  /** Сторона по направлению от начала оси к концу. */
  side: 'left' | 'right'
  /** Расстояние от начала оси до проекции опорной точки. */
  offset: Expr
  /** Отступ от грани стены в выбранную сторону. */
  gap: Expr
}

/** Объект, установленный в помещении. */
export interface Placement extends Entity {
  /** Ссылка на помещение. */
  roomRef: string
  /** Привязка в горизонтальной плоскости. */
  anchor: FreeAnchor | WallAnchor
  /** Высота опорной точки над чистовым полом помещения. */
  elevation: Expr
}

/** Экземпляр изделия с опорой в середине нижнего заднего ребра. */
export interface Furniture extends Placement {
  /** Идентификатор изделия во внешнем реестре мебели. */
  modelRef: string
}

/** Точка подключения оборудования. */
export interface Connection extends Placement {
  /** Инженерная система. */
  system: 'power' | 'water' | 'drain' | 'ventilation'
}

/** Исходный JSON-документ одного этажа. */
export interface ArchitecturalPlan extends Entity {
  /** Производные переменные в полях anchor и elevation. */
  bindings?:Record<string,GeometryBinding>
  /** Дополнительное оборудование, свет и предметы. */
  fixtures?:Fixture[]
  /** Идентификатор формата. */
  format: 'architectural-plan'
  /** Версия контракта данных. */
  version: '2'
  /** Единица линейных размеров. */
  units: 'mm'
  /** Независимые параметры, допускающие переопределение при расчёте. */
  parameters: Record<string, number>
  /** Производные значения в общем с параметрами пространстве имён. */
  formulas: Record<string, Expr>
  /** Общие опорные точки. */
  vertices: Vertex[]
  /** Помещения этажа. */
  rooms: Room[]
  /** Стены и перегородки. */
  walls: Wall[]
  /** Проёмы в стенах. */
  openings: Opening[]
  /** Размещённые экземпляры мебели. */
  furniture: Furniture[]
  /** Инженерные подключения. */
  connections: Connection[]
}

/** Именованная ссылка в выражении привязки или отметки. */
export interface GeometryBinding {
  /** ID экземпляра, не ID документа изделия. */
  instanceRef:string
  /** Габарит по родной оси либо крайняя грань в системе этажа. */
  property:'width'|'depth'|'height'|'xMin'|'xMax'|'yMin'|'yMax'|'zMin'|'zMax'
}
/** Элемент обстановки, не входящий в дерево изделий. */
export interface Fixture extends Entity {
  /** Номер помещения. */
  roomRef?:string
  /** Слой для фильтрации. */
  layer:string
  /** Роль объекта. */
  kind:string
  /** Границы частей, X Y Z min и X Y Z max, мм. */
  parts:[number,number,number,number,number,number][]
  /** Допущение или комментарий автора. */
  note?:string
  /** При открытом варианте этого экземпляра элемент убирается. */
  hideWhenOpen?:string
}
export {default as planSchema} from './schema.json' with {type:'json'}
