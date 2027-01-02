import type {Plugin} from 'vite'

/** Страница для независимой проверки двух виджетов доступна только в тестовой сборке. */
export function testFixture():Plugin {
  return {
    name:'viewer-test-fixture',
    transformIndexHtml:{
      order:'pre',
      handler(html,ctx){
        if(ctx.path==='/demo/apartment.html')return html.replace('src="./apartment.ts"','src="../../../../tools/vite/test/walk.ts"')
        return ctx.path==='/demo/index.html'?html.replace('src="/index.ts"','src="../../../../tools/vite/test/fixture.ts"'):html
      }
    }
  }
}
