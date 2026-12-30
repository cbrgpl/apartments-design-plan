import base from './examples/base.json' with {type:'json'}
import wardrobe from './examples/wardrobe.json' with { type: 'json' }
import type { FurnitureModel } from './model.ts'

export const sampleWardrobe = wardrobe as unknown as FurnitureModel
export { catalog, inspect, type ResolvedNode, type Motion } from './resolve.ts'
export type {
  Catalog, Component, Expr, Fastening, FasteningMethod, FurnitureModel, Material,
  Module, Node, Opening, Panel, PartNumber, Point, Size, TextureRef
} from './model.ts'
export const sampleBase=base as unknown as FurnitureModel
