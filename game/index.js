'use strict'

// Вход для Node.js. Исходные скрипты плана объявляют переменные в общей области страницы.
const {readFileSync}=require('node:fs')
const {compileFunction}=require('node:vm')
const {createHome}=require('./apartment/map.js')
const {createDemo}=require('./core/demo.js')

const planSource=['../plan/model.js','../plan/rooms.js','../plan/history/c9f02784018f.js','apartment/blocks.js']
  .map(file=>readFileSync(__dirname+'/'+file,'utf8')).join('\n;\n')
const blocks=compileFunction(planSource+'\n;return apartmentBlocks()')()
function apartment(){return createHome(blocks)}
function newDemo(){return createDemo(apartment())}

module.exports={newDemo,apartment,planSource}
