'use strict'

// Вход для Node.js. Исходные скрипты плана объявляют переменные в общей области страницы.
const {readFileSync}=require('node:fs')
const {compileFunction}=require('node:vm')
const {createHome}=require('./apartment/map.js')
const {createLife}=require('./core/life.js')

const planSource=['../plan/model.js','../plan/rooms.js','../plan/proposal.js','apartment/blocks.js']
  .map(file=>readFileSync(__dirname+'/'+file,'utf8')).join('\n;\n')
const blocks=compileFunction(planSource+'\n;return apartmentBlocks()')()
function apartment(){return createHome(blocks)}
function newGame(saved){return createLife(apartment(),saved)}

module.exports={newGame,apartment,planSource}
