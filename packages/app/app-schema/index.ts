import {createApp} from 'vue'
import Schema from './Schema.vue'
import type {Context} from './project'
import './style.css'

export type {Context,SchemaProject} from './project'

/** Публичная точка входа плана, каталога, деталировки и альбома. */
export function mountSchema(root:HTMLElement,context:Context){
  return createApp(Schema,{context}).mount(root)
}
