import type {VoxelProject} from './project'
export type {VoxelProject} from './project'
import {apartmentBlocks} from './blocks'
import {createHome} from './map'
import {createDemo} from './demo'

export {apartmentBlocks,finish,roomFloor} from './blocks'
export {cell,ix,iy,iz,plane,width} from './coordinates'
export {createDemo} from './demo'
export {createDevices} from './devices'
export {apartmentFixtures,type Fixture} from './fixtures'
export {createFronts} from './fronts'
export {eveningPass,litVoxels} from './lighting'
export {createHome} from './map'
export {actionName,objectView} from './objects'
export {voxelize} from './world'

export function apartment(data:VoxelProject){return createHome(apartmentBlocks(data))}
export function newDemo(data:VoxelProject){return createDemo(apartment(data))}
