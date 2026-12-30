import type * as T from 'three'

export type Part = T.Mesh<T.BufferGeometry & {
  parameters: { width: number, height: number, depth: number }
}, T.MeshLambertMaterial | T.MeshBasicMaterial> & {
  children: T.LineSegments<T.EdgesGeometry, T.LineBasicMaterial>[]
}
