import {writeFileSync} from 'node:fs'
import bank from '../practice/index.mjs'

writeFileSync(new URL('../public/data/bank.json',import.meta.url), JSON.stringify(bank)+'\n')
console.log(bank.questions.length+' decisions across '+bank.themes.length+' topics and '+bank.studies.length+' cases.')
