// Testes das regras de ensalamento com os dados fictícios. Rodar: node testes/regras.test.js
const assert = require('assert');
const R = require('../js/regras.js');
const D = require('../js/dados-demo.js');

let ok = 0;
function teste(nome, fn) { fn(); ok++; console.log('✓ ' + nome); }
const demo = D.criarDemo();
const aluno = (id, s = demo) => R.mapaAlunos(s)[id];

teste('a demonstração não tem choques nem salas acima da capacidade', () => {
  const v = R.validar(demo);
  assert.deepStrictEqual(v.erros.map((e) => e.msg), []);
});

teste('alunos com o mesmo nome têm identificadores diferentes', () => {
  const lucas = demo.alunos.filter((a) => a.nome === 'Lucas Oliveira');
  assert.strictEqual(lucas.length, 2);
  assert.notStrictEqual(lucas[0].id, lucas[1].id);
});

teste('Eduarda: Aprofundamento em Português e Robótica, 2h cada', () => {
  const eduarda = demo.alunos.find((a) => a.nome === 'Eduarda Santos');
  const p = R.progresso(demo, eduarda);
  assert.deepStrictEqual(p.linhas.map((l) => [l.item, l.tem, l.horas]), [['aprof-port', 2, 2], ['robotica', 2, 2]]);
});

teste('choque: aluno não pode estar em duas atividades no mesmo horário', () => {
  const eduarda = demo.alunos.find((a) => a.nome === 'Eduarda Santos');
  const ocupado = R.alocacoesDoAluno(demo, eduarda.id)[0];
  assert.match(R.podeAlocar(demo, eduarda, 'intervalo', ocupado.slot), /já está em/);
  const s = R.clonar(demo);
  s.alocacoes.push({ alunoId: eduarda.id, slot: ocupado.slot, sala: '', curso: 'intervalo' });
  const v = R.validar(s);
  assert.strictEqual(v.ok, false);
  assert.ok(v.erros.some((e) => e.tipo === 'choque'));
});

teste('sala lotada: Mesas do Reforço (1º ao 5º) com 5/5 na terça às 16h', () => {
  assert.strictEqual(R.ocupantes(demo, 'ter-16', 'reforco', 'mesas').length, 5);
  const novo = { id: 'x', nome: 'Teste', serie: '3º ano', presenca: { ter: { entrada: 14, saida: 17 } }, contratos: [] };
  assert.match(R.podeAlocar(demo, novo, 'reforco-15', 'ter-16'), /lotada \(5\/5\)/);
  // as cadeiras do 6º ao 9º têm limite próprio
  const novo69 = Object.assign({}, novo, { serie: '7º ano', presenca: { ter: { entrada: 15, saida: 17 } } });
  assert.strictEqual(R.podeAlocar(demo, novo69, 'reforco-69-port', 'ter-16'), null);
});

teste('curso só no horário ofertado da Grade 2027 e na série certa', () => {
  const a = { id: 'y', nome: 'Teste', serie: '2º ano', presenca: { seg: { entrada: 14, saida: 18 }, sex: { entrada: 14, saida: 18 } }, contratos: [] };
  assert.match(R.podeAlocar(demo, a, 'aprof-mat', 'seg-14'), /não é ofertado/);
  assert.match(R.podeAlocar(demo, a, 'robotica', 'seg-14'), /não é ofertado/);
  assert.match(R.podeAlocar(demo, a, 'prog', 'sex-14'), /a definir/);
  assert.match(R.podeAlocar(demo, a, 'reforco-69-port', 'seg-14'), /série/);
  assert.match(R.podeAlocar(demo, a, 'aprof-port', 'ter-14'), /fora dos dias/);
});

teste('duas turmas na mesma sala no mesmo horário é bloqueado', () => {
  const s = R.clonar(demo);
  s.cursos.find((c) => c.id === 'aprof-mat').janelas.push({ dia: 'seg', inicio: 14, fim: 15 });
  const a = s.alunos.find((x) => x.nome === 'Bruno Henrique Lima');
  assert.match(R.podeAlocar(s, a, 'aprof-mat', 'seg-14') || '', /ocupada com Aprof. Português|já está em/);
  s.alocacoes = s.alocacoes.filter((x) => !(x.alunoId === a.id && x.slot === 'seg-14'));
  s.alocacoes.push({ alunoId: a.id, slot: 'seg-14', curso: 'aprof-mat' });
  assert.ok(R.validar(s).erros.some((e) => e.tipo === 'sala-dupla'));
});

teste('montar horário de aluno novo preserva os outros e aponta oficinas a definir', () => {
  const s = R.clonar(demo);
  s.alunos.push({ id: '900', nome: 'Aluno Novo', serie: '2º ano', plano: 'anual-13-2', contratos: R.contratosDoPlano('anual-13-2', 'aprof-port'),
    presenca: { seg: { entrada: 14, saida: 17 }, ter: null, qua: { entrada: 14, saida: 17 }, qui: null, sex: null }, situacao: 'novo' });
  const r = R.montarHorario(s, '900');
  assert.ok(R.validar(r.estado).ok);
  const p = R.progresso(r.estado, aluno('900', r.estado));
  const tem = Object.fromEntries(p.linhas.map((l) => [l.item, l.tem]));
  assert.strictEqual(tem['aprof-port'], 2);
  assert.strictEqual(tem['reforco-15'], 2);
  assert.strictEqual(tem.oficinas, 0);
  assert.ok(r.pendentes.some((x) => x.item === 'oficinas' && /não definido/.test(x.motivo)));
  assert.ok(p.intervalos.length >= 1 && p.intervalos.length <= 2, 'no máximo um intervalo por dia');
  s.alocacoes.forEach((a) => assert.ok(r.estado.alocacoes.some((b) => b.alunoId === a.alunoId && b.slot === a.slot && b.curso === a.curso)));
});

teste('quando a oficina ganha horário, a montagem encaixa', () => {
  const s = R.clonar(demo);
  const socio = s.cursos.find((c) => c.id === 'socio');
  socio.status = 'definido';
  socio.janelas = [{ dia: 'qua', inicio: 14, fim: 18 }];
  const ana = s.alunos.find((a) => a.nome === 'Ana Clara Souza');
  const r = R.montarHorario(s, ana.id);
  const p = R.progresso(r.estado, aluno(ana.id, r.estado));
  assert.ok(p.linhas.find((l) => l.item === 'oficinas').tem >= 1);
  assert.ok(R.validar(r.estado).ok);
});

teste('pacotes 2027: horas por semana batem com as tabelas', () => {
  const total = (id) => R.PLANO[id].itens.reduce((n, [, h]) => n + h, 0);
  assert.strictEqual(total('anual-13-2'), 6);
  assert.strictEqual(total('anual-13-5'), 15);
  assert.strictEqual(total('anual-45-3'), 9);
  assert.strictEqual(total('sem-45-3'), 9);
  assert.strictEqual(total('anual-alfab-2'), 6);
});

console.log('\n' + ok + ' testes passaram.');
