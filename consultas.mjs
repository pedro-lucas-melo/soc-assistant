// Lógica da demonstração. O seletor de tarefa simula a saída estruturada do agente.
const campos = ['rule.description','agent.name','rule.level','rule.id'];
const retorno = ['timestamp','agent.name','rule.id','rule.description','rule.level'];
const janelas = {
  hoje: ['now/d','now','hoje'],
  ontem: ['now-1d/d','now/d','ontem'],
  desde_ontem: ['now-1d/d','now','desde ontem'],
  ultimas_24h: ['now-24h','now','nas últimas 24h']
};
function parametros(p) {
  const op = p.operacao;
  if (!['total','ranking','lista'].includes(op)) throw Error('Operação inválida');
  const periodo = p.periodo ?? 'ultimas_24h';
  if (!Object.hasOwn(janelas,periodo)) throw Error('Período inválido');
  const [gte,lt,rotulo]=janelas[periodo];
  const n=p.quantidade ?? 5;
  if(!Number.isInteger(n) || n<1 || n>10) throw Error('Use um inteiro entre 1 e 10');
  const campo=p.agrupar ?? 'rule.description';
  if (!campos.includes(campo)) throw Error('Agrupamento inválido');
  const filtros=[{range:{timestamp:{gte,lt,time_zone:'-03:00'}}}];
  if(p.nivelMinimo!==undefined) {
    if(!Number.isInteger(p.nivelMinimo) || p.nivelMinimo<0 || p.nivelMinimo>15) throw Error('Nível inválido');
    filtros.push({range:{'rule.level':{gte:p.nivelMinimo}}});
  }
  if(p.agente!==undefined) {
    if(typeof p.agente!=='string' || !/^[a-z0-9._-]{1,48}$/i.test(p.agente)) throw Error('Agente inválido');
    filtros.push({term:{'agent.name':p.agente}});
  }
  if(p.fonte!==undefined) {
    if(p.fonte!=='workspace') throw Error('Fonte inválida');
    filtros.push({term:{'rule.groups':'google_workspace'}});
  }
  const body={size:0,track_total_hits:true,query:{bool:{filter:filtros}}};
  if(op==='ranking') body.aggs={ranking:{terms:{field:campo,size:n}}};
  if(op==='lista') Object.assign(body,{size:n,sort:[{timestamp:'desc'}],_source:[...retorno]});
  return {ferramenta:op==='lista'?'listar_alertas':'consultar_alertas',rotulo,body};
}
// Implementa só o subconjunto de consultas usado pelas amostras. Relógio fixo em UTC-03.
function simular(plano,eventos,agora) {
  const {body,rotulo}=plano;
  const now=Date.parse(agora);
  if(!Number.isFinite(now)) throw Error('Relógio inválido');
  const dia=86400000, fuso=3*3600000;
  const meiaNoite=Math.floor((now-fuso)/dia)*dia+fuso;
  const tempo={'now':now,'now/d':meiaNoite,'now-1d/d':meiaNoite-dia,'now-24h':now-dia};
  const get=(o,k)=>k.split('.').reduce((v,s)=>v?.[s],o);
  const rows=eventos.filter(ev=>body.query.bool.filter.every(f=>{
    if(f.range?.timestamp) {
      const {gte,lt}=f.range.timestamp, t=Date.parse(ev.timestamp);
      return t>=tempo[gte] && t<tempo[lt];
    }
    if(f.range?.['rule.level']) return ev.rule.level>=f.range['rule.level'].gte;
    const [key,value]=Object.entries(f.term)[0],v=get(ev,key);
    return Array.isArray(v)?v.includes(value):v===value;
  }));
  const saida={periodo:rotulo,total:rows.length};
  if(body.size) {
    saida.itens=rows.sort((a,b)=>Date.parse(b.timestamp)-Date.parse(a.timestamp))
      .slice(0,body.size).map(e=>Object.fromEntries(body._source.map(k=>[k,get(e,k)])));
  }
  if(body.aggs) {
    const {field,size}=body.aggs.ranking.terms, contagem=new Map();
    for(const e of rows) {
      const k=get(e,field);
      if(k!=null) contagem.set(k,(contagem.get(k)??0)+1);
    }
    saida.ranking=Array.from(contagem,([key,doc_count])=>({key,doc_count}))
      .sort((a,b)=>b.doc_count-a.doc_count || String(a.key).localeCompare(String(b.key))).slice(0,size);
  }
  return saida;
}
export {parametros,simular};
