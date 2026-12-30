// Клавиши на свободных гранях стен. Размеры и координаты в мм.
import type {Unit} from './storage'

export function lightSwitches(): (Required<Pick<Unit,'room'|'box'|'face'|'id'>> & {label:string})[]{
  return [
    {id:'light-1',room:1,box:[7200,-500,1050,7240,-350,1200],face:'+x',label:'Свет спальни'},
    {id:'light-2',room:2,box:[5450,-140,1050,5600,-100,1200],face:'-z',label:'Свет офиса'},
    {id:'light-3',room:3,box:[4210,-500,1050,4250,-350,1200],face:'-x',label:'Свет кабинета'},
    {id:'light-4',room:4,box:[2450,3860,1150,2600,3900,1300],face:'-z',label:'Свет кухни-гостиной'},
    {id:'light-work',room:4,box:[2630,3860,1150,2780,3900,1300],face:'-z',label:'Подсветка столешницы'},
    {id:'light-6',room:6,box:[5900,1100,1050,6050,1140,1200],face:'+z',label:'Свет постирочной'},
    {id:'light-7',room:7,box:[8450,0,1050,8600,40,1200],face:'+z',label:'Свет санузла'},
    {id:'light-8',room:8,box:[6950,0,1050,7100,40,1200],face:'+z',label:'Свет коридора'},
    {id:'light-9',room:9,box:[6400,2200,1050,6550,2240,1200],face:'+z',label:'Свет прихожей'}
  ]
}
