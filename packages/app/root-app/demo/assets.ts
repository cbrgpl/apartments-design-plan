import {mountModels} from '@apartments/walk'
import {catalogRooms,modelLinks,walkModels} from 'current-apartments'
import {language} from '../localization'

document.documentElement.lang=language.locale
document.title=language.text('Модели квартиры')+' · '+language.t('project')
await mountModels(document.getElementById('app')!,{
  catalog:walkModels,links:modelLinks,rooms:catalogRooms,language,base:new URL('../assets/',location.href).href
})
