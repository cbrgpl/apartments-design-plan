import type {Component} from 'vue'

/** Общий контекст страницы. Конкретное приложение определяет тип своей части данных. */
export interface SiteContext<P> {
  /** Редакция документа или визуализации. */
  revision:string
  /** Данные выбранного проекта. */
  project:P
  /** Меню разделов, предоставленное оболочкой. */
  navigation:Component
  /** Переводы интерфейса и проектных названий. */
  language:{
    readonly locale:'ru'|'en'
    t(id:string,values?:Record<string,unknown>):string
    text(label:string):string
  }
  /** Базовый URL сохраняет префикс статического сайта. */
  base:string
}

declare module 'vue' {
  interface ComponentCustomProperties {
    /** Перевод названия или подписи из данных проекта. */
    $label:(label:string|undefined)=>string
  }
}
