import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {parametros,simular} from './consultas.mjs';
const read = p => JSON.parse(readFileSync(new URL(p,import.meta.url),'utf8'));
const {agora,eventos,casos}=read('exemplos/laboratorio.json');
const consulta=(p,rows=eventos)=>simular(parametros(p),rows,agora);
const respostas=casos.map(c=>consulta(c.parametros));
assert.deepEqual(respostas.map(x=>x.total),[2,1,3,8,3]);
assert.deepEqual(respostas[3].ranking.map(x=>x.doc_count),[3,3,2]);
assert.deepEqual(respostas[4].itens.map(x=>x.timestamp.slice(11,16)),['16:52','15:00']);
assert.equal(consulta({operacao:'total',periodo:'desde_ontem'}).total,10);
assert.equal(consulta({operacao:'total',periodo:'hoje'}).total,5);
assert.equal(consulta({operacao:'total',periodo:'ontem'}).total,5);
assert.equal(consulta({operacao:'lista',agente:'sem-eventos'}).itens.length,0);
assert.equal(consulta({operacao:'total'},[...eventos,{...eventos[0],timestamp:agora}]).total,8);
assert.equal(consulta({operacao:'total'},[...eventos,eventos[0]]).total,9);
assert.ok(!JSON.stringify(consulta({operacao:'lista'},[{...eventos[0],full_log:'interno'}])).includes('interno'));
for (const p of [{quantidade:11},{quantidade:0},{quantidade:0.5},{agrupar:'full_log'},{periodo:'livre'},{agente:'*'},{nivelMinimo:-1}]) {
  assert.throws(()=>parametros({operacao:'lista',...p}));
}
const lab=read('workflows/laboratorio.json');
assert.equal(lab.active,false);
let items=[];
for(const n of lab.nodes.slice(1)) {
  items=vm.runInNewContext('(function(){'+n.parameters.jsCode+'\n})()',{$input:{all:()=>items}},{timeout:1000,contextCodeGeneration:{strings:false,wasm:false}});
}
assert.deepEqual(JSON.parse(JSON.stringify(items)).map(x=>x.json.resultado),respostas);
if(process.argv.includes('--detalhes')) console.log(JSON.stringify(items.map(i=>i.json),null,2));
else for (const [i,c] of casos.entries()) console.log(c.pergunta,JSON.stringify(respostas[i]));
console.log('OK · períodos, totais, ranking, listagem, campos e simulação dos nós de código.');
