/** Длины в метрах, углы поворота размещений в градусах. */
export type Point=[number,number,number]
export type Box=[w:number,h:number,d:number,x:number,y:number,z:number,color:number]
export interface Rules {
  pairs?:[string,string,string[],string[]][]
  requires?:[dependent:string,prerequisite:string][]
}
export interface Studio {
  eye:Point,tilt:number,limits:[number,number,number,number],center:Point
  wall:number,tiles:{start:Point,columns:number,rows:number,step:number,width:number,height:number}
}
export interface Devices {
  kettle?:{id:string,model:string,base:string,lid:string,body:string[],indicator:string,pivot:Point,angle:number,
    water:Point,radius:number,table:string,counter:Point,baseCenter:Point,drop:number,hand:Point}
  oven?:{door:string,model:string,display:string,panel:string[],glass:string,bulb:Point}
  light?:{id:string,strips:{model:string,bulbs:Point[]}[]}
}
export interface Layout {
  doors?:[id:string,name:string,room:number,x:number,z:number,yaw:number,width:number,dir:number,glass?:boolean][]
  windows?:{model:string,key:string,width:number,height:number,y:number,gap:number,handle:string,angle:number}[]
  shades?:{model:string,key:string,axis:'x'|'y',pivot?:number,stretch:number}[]
  glazing?:{model:string,width:number,height:number,y:number,spacing:number,panes:{x:number,key?:string}[]}
  replacements?:{model:string,keep:number,boxes:Box[],groups:{name:string,boxes:Box[]}[]}[]
  extensions?:{model:string,key:string,name:string,boxes:Box[],travel:number}[]
  lamps?:{model:string,offset:number,materials:string[]}[]
  screens?:{model:string,panel:string,color:number}[]
}
export interface SolarSite {lat:number,lon:number,utcMinutes:number}
export interface Environment {
  ground:number,seed:number,scale:number,tilt:number,anchor:number[],offset:number[]
  blocks:[number,number,number,number,number,number,number][]
  names:string[],labels:[number,number,string][],boundary:number[][],highlight:string,hideAt:Record<string,number>
  roads:[[number,number][],number,boolean?][]
  podium:[number,number,number,number,number]
  groves:number[][]
  treeHeight:(x:number,z:number,height:number)=>number
  skipBlock:(row:number,x:number,z:number)=>boolean
}
export interface LoftView {name:string,hash:string,prefix:string,halfWidth:number,left:number,right:number}
export interface TourProfile {
  roomViews:Record<number,string>
  overhead?:string[]
  initial?:string
  extraViews?:{room:number,name:string,eye:Point,yaw:number,pitch:number}[]
  adjust?:{name:string,whenX?:number,eye?:Point,yaw?:number,pitch?:number,nearest?:boolean}[]
  groups?:[string,string[],string][]
  lofts?:LoftView[]
  environment?:Environment
  lighting?:{
    wood:string[],cloth:string[],background:string,ceiling:string,floor:string,shade:string,shadePrefix:string,diffuser:string,opal:string,strip:string,
    mirror:string,sill:string[],indicator:string,windowPoints:(x:number,z:number)=>Point[],
    mirrorView?:{name:string,other:string,minZ:number,eye:Point}
  }
  calibration?:{
    worldModels:string[]
    levels:[string,number,number][]
    frame:string,panel:string,glass:string,post:string,postZ:number,newPostZ:number
    bars:[number,number,number,number,number,number][]
    rails:[number,number,number,number,number,number][]
    adjust:(name:string,p:{x:number,y:number,z:number},scale:{x:number,y:number,z:number})=>void
  }
  sun?:SolarSite & {city:string,date:string,minute:number,bearing:number,
    examples:{title:string,views:{name:string,label:string,minutes:number,date?:string,pose?:string}[]}[]}
  scenario?:{name:string,help:string,from:string,steps:{to:string,action:string,seconds:number}[]}
  preset?:Record<number,{eye:Point,target:Point}>
  focus?: (key:string,room:number,target:Point,eye:Point)=>Point|undefined
}
export interface WalkProfile {
  storage:string
  rooms:number[]
  aliases?:Record<string,string>
  rules?:Rules
  layout?:Layout
  tour:TourProfile
}
