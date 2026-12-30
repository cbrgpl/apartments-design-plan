export { buildAssembly, mechanismScene, type Assembly, type AssemblyStep, type Branch, type Part } from './scene/index.ts'
export { inspect, catalog, sampleWardrobe, sampleBase } from './parametric/index.ts'
export type {
  Catalog, Component, Expr, Fastening, FasteningMethod, FurnitureModel, Material,
  Module, Motion, Node, Opening, Panel, PartNumber, Point, ResolvedNode, Size, TextureRef
} from './parametric/index.ts'
export {buildFurnitureScene,type FurnitureOptions,assemblySteps} from './scene/index.ts'
export {furnitureTools,furnitureLenses} from './lenses/index.ts'
export {drawerSpace,shelfSpaces} from './scene/index.ts'
