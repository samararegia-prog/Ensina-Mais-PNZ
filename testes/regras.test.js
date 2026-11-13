// Testes das regras com os dados fictícios. Rodar: node testes/regras.test.js
const assert = require('assert');
const R = require('../js/regras.js');
const D = require('../js/dados-demo.js');

let ok = 0;
function teste(nome, fn) { fn(); ok++; console.log('✓ ' + nome); }

const demo = D.criarDemo();

teste('a grade de demonstração é válida (sem erros que bloqueiam)', () => {
  const v = R.validar(demo);
  assert.deepStrictEqual(v.erros.map((e) => e.msg), []);
  assert.ok(v.avisos.some((a) => a.tipo === 'responsavel'), 'deveria avisar Tia Rosa em duas salas');
});

teste('20 alunos no pacote e homônimos com IDs diferentes', () => {
  assert.strictEqual(demo.alunos.filter((a) => a.modalidade === 'pacote').length, 20);
  const lucas = demo.alunos.filter((a) => a.nome === 'Lucas Oliveira');
  assert.strictEqual(lucas.length, 2);
  assert.notStrictEqual(lucas[0].id, lucas[1].id);
});

teste('cenário 1: rodízio 5 + 5 válido (Seg 14h e 15h)', () => {
  for (const slot of ['seg-14', 'seg-15']) {
    const m = R.mapaAlunos(demo);
    const g1 = (sala) => R.alunosNaCelula(demo, slot, sala).filter((id) => m[id].grupo === 'G1').length;
    assert.strictEqual(g1('brinquedoteca'), 5);
    assert.strictEqual(g1('reforco'), 5);
  }
  assert.strictEqual(R.contagem(demo, 'seg-14', 'reforco'), 7);
});

teste('cenário 2: aluno em duas salas bloqueia o salvamento', () => {
  const s = R.clonar(demo);
  s.alocacoes.push({ alunoId: '001', slot: 'ter-14', sala: 'reforco' });
  const v = R.validar(s);
  assert.strictEqual(v.ok, false);
  assert.strictEqual(v.erros.length, 1);
  assert.strictEqual(v.erros[0].tipo, 'conflito');
});

teste('cenário 3: 7 avulsos no Reforço, só cabem 3 do subgrupo', () => {
  assert.strictEqual(R.contagem(demo, 'qua-14', 'reforco'), 7);
  const r = R.simularRodizio(demo, { slot: 'qua-14', grupo: 'G2', modo: 'dividir', salaA: 'brinquedoteca', salaB: 'reforco', limite: 5 });
  const em = (sala) => r.alocados.filter((a) => a.sala === sala).length;
  assert.strictEqual(em('brinquedoteca'), 5);
  assert.strictEqual(em('reforco'), 3);
  assert.strictEqual(r.pendentes.length, 2);
  assert.ok(r.pendentes.every((p) => p.sugestoes.some((x) => x.tipo === 'mesmo-horario' && x.sala === 'oficinas')));
  assert.ok(R.validar(r.estado).ok, 'o resultado do rodízio deve ser salvável');
  assert.strictEqual(R.pendenciasAtivas(r.estado).length, 2);
});

teste('limite de rodízio: 6º aluno do grupo na mesma sala é erro', () => {
  const s = R.clonar(demo);
  s.alocacoes = s.alocacoes.filter((a) => !(a.alunoId === '006' && a.slot === 'seg-14'));
  s.alocacoes.push({ alunoId: '006', slot: 'seg-14', sala: 'brinquedoteca' });
  assert.ok(R.validar(s).erros.some((e) => e.tipo === 'rodizio'));
});

teste('curso não cadastrado no horário é bloqueado', () => {
  const s = R.clonar(demo);
  s.alocacoes.push({ alunoId: '011', slot: 'qua-14', sala: 'apoio' }); // Apoio qua 14h é Português; 011 faz Matemática
  assert.ok(R.validar(s).erros.some((e) => e.tipo === 'atividade'));
  const s2 = R.clonar(demo);
  s2.alocacoes.push({ alunoId: '011', slot: 'qua-16', sala: 'apoio' }); // atividade indefinida
  assert.ok(R.validar(s2).erros.some((e) => e.tipo === 'indefinida'));
});

teste('sugerir encaixes preserva o que existe e preenche Qua 14h', () => {
  const r = R.sugerirEncaixes(demo);
  assert.strictEqual(r.propostas.length, 10);
  assert.ok(r.propostas.every((p) => p.slot === 'qua-14'));
  const novo = R.aplicarPropostas(demo, r.propostas);
  assert.ok(R.validar(novo).ok);
  demo.alocacoes.forEach((a) => assert.ok(novo.alocacoes.some((b) => b.alunoId === a.alunoId && b.slot === a.slot && b.sala === a.sala)));
  assert.strictEqual(R.semAlocacao(novo, 'qua-14').length, 0);
  // G2-B precisa de Reforço; deve ganhar as 3 vagas
  const m = R.mapaAlunos(novo);
  assert.ok(R.alunosNaCelula(novo, 'qua-14', 'reforco').filter((id) => m[id].grupo === 'G2').every((id) => m[id].subgrupo === 'B'));
});

teste('quando não cabe todo mundo, mostra sala e horário onde falta vaga', () => {
  const s = R.clonar(demo);
  s.ofertas['qua-14'].brinquedoteca.status = 'fechada';
  s.ofertas['qua-14'].oficinas.capacidade = 6;
  const r = R.sugerirEncaixes(s);
  assert.ok(r.faltas.length === 1 && r.faltas[0].slot === 'qua-14');
  assert.ok(r.faltas[0].quantidade > 0 && r.faltas[0].lotadas.length > 0);
});

console.log('\n' + ok + ' testes passaram.');
