import {mountKettle} from '@apartments/walk'
import {walkModels,devices} from 'current-apartments'
import {language} from '../localization'

const row=walkModels.instances.find(item=>item.id===devices.kettle.model)!
document.documentElement.lang=language.locale
document.title=language.text('Чайник')+' · '+language.t('project')
if(location.hash==='#kitchen')location.replace('../walk/#'+devices.kettle.id)
else await mountKettle(document.getElementById('app')!,{
  folder:new URL('../assets/'+row.assetRef+'/',location.href).href,language
})
