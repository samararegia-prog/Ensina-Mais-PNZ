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

teste('sala lotada: Reforço 1º ao 5º com 5/5 na terça às 16h', () => {
  assert.strictEqual(R.ocupantes(demo, 'ter-16', 'reforco15').length, 5);
  const novo = { id: 'x', nome: 'Teste', serie: '3º ano', presenca: { ter: { entrada: 14, saida: 17 } }, contratos: [] };
  assert.match(R.podeAlocar(demo, novo, 'reforco-15', 'ter-16'), /lotada \(5\/5\)/);
  // o Reforço 6º ao 9º é outra sala, com lugares próprios
  const novo69 = Object.assign({}, novo, { serie: '7º ano', presenca: { ter: { entrada: 15, saida: 17 } } });
  assert.strictEqual(R.podeAlocar(demo, novo69, 'reforco-69-port', 'ter-16'), null);
});

teste('curso só no horário ofertado da Grade 2027 e na série certa', () => {
  const a = { id: 'y', nome: 'Teste', serie: '2º ano', presenca: { seg: { entrada: 14, saida: 18 }, sex: { entrada: 14, saida: 18 } }, contratos: [] };
  assert.match(R.podeAlocar(demo, a, 'aprof-mat', 'seg-14'), /não é ofertado/);
  assert.match(R.podeAlocar(demo, a, 'robotica', 'seg-14'), /não é ofertado/);
  assert.match(R.podeAlocar(demo, a, 'leitura', 'sex-14'), /não é ofertado/);
  const s2 = R.clonar(demo); s2.cursos.find((c) => c.id === 'prog').status = 'a-definir';
  assert.match(R.podeAlocar(s2, a, 'prog', 'sex-14'), /a definir/);
  assert.match(R.podeAlocar(demo, a, 'reforco-69-port', 'seg-14'), /série/);
  assert.match(R.podeAlocar(demo, a, 'aprof-port', 'ter-14'), /fora dos dias/);
});

teste('Alfabetização tem sala própria; Programação fica no Apoio Escolar na sexta', () => {
  assert.strictEqual(R.cursoPorId(demo, 'alfab').sala, 'alfab');
  assert.ok(['sex-14', 'sex-15', 'sex-16', 'sex-17'].some((sl) => R.ocupantes(demo, sl, 'alfab').length > 0));
  const sofia = demo.alunos.find((a) => a.nome === 'Sofia Tavares');
  assert.strictEqual(R.progresso(demo, sofia).linhas.find((l) => l.item === 'prog').tem, 2);
  assert.ok(R.alocacoesDoAluno(demo, sofia.id).filter((x) => x.curso === 'prog').every((x) => x.slot.startsWith('sex-')));
});

teste('Apoio Escolar aceita turmas de cursos diferentes no mesmo horário, dividindo os lugares', () => {
  const s = R.clonar(demo);
  R.cursoPorId(s, 'prog').janelas.push({ dia: 'seg', inicio: 14, fim: 15 });
  const novo = { id: 'z', nome: 'Teste', serie: '5º ano', presenca: { seg: { entrada: 14, saida: 16 } }, contratos: [] };
  assert.ok(R.cursosNaSala(s, 'seg-14', 'apoio').includes('aprof-port'));
  assert.strictEqual(R.podeAlocar(s, novo, 'prog', 'seg-14'), null);
  R.salaPorId(s, 'apoio').capacidade = R.ocupantes(s, 'seg-14', 'apoio').length;
  assert.match(R.podeAlocar(s, novo, 'prog', 'seg-14') || '', /lotada/);
});

teste('nas salas de uma turma só (ex.: Oficinas) duas turmas no mesmo horário é bloqueado', () => {
  const s = R.clonar(demo);
  const ocup = s.alocacoes.find((x) => x.curso === 'leitura' || x.curso === 'socio');
  const outro = ocup.curso === 'leitura' ? 'socio' : 'leitura';
  const a = s.alunos.find((x) => R.presente(x, ocup.slot) && x.id !== ocup.alunoId && R.serieOk(R.cursoPorId(s, outro), x));
  assert.match(R.podeAlocar(s, a, outro, ocup.slot) || '', /ocupada com|já está em/);
  s.alocacoes = s.alocacoes.filter((x) => !(x.alunoId === a.id && x.slot === ocup.slot));
  s.alocacoes.push({ alunoId: a.id, slot: ocup.slot, curso: outro });
  assert.ok(R.validar(s).erros.some((e) => e.tipo === 'sala-dupla'));
});

teste('montar horário de aluno novo: aprofundamento e reforço primeiro, oficina completa as horas', () => {
  const s = R.clonar(demo);
  s.alunos.push({ id: '900', nome: 'Aluno Novo', serie: '2º ano', plano: 'anual-13-2', contratos: R.contratosDoPlano('anual-13-2', 'aprof-port'),
    presenca: { seg: { entrada: 14, saida: 17 }, ter: null, qua: { entrada: 14, saida: 17 }, qui: null, sex: null }, situacao: 'novo' });
  const r = R.montarHorario(s, '900', { reforco: true });
  assert.ok(R.validar(r.estado).ok);
  const a = aluno('900', r.estado);
  const p = R.progresso(r.estado, a);
  const tem = Object.fromEntries(p.linhas.map((l) => [l.item, l.tem]));
  assert.deepStrictEqual(tem, { 'aprof-port': 2, 'reforco-15': 2, oficinas: 2 });
  assert.deepStrictEqual(R.pendenciasAluno(r.estado, a).semAtividade, []);
  s.alocacoes.forEach((x) => assert.ok(r.estado.alocacoes.some((y) => y.alunoId === x.alunoId && y.slot === x.slot && y.curso === x.curso)));
});

teste('pacote com Aprofundamento em Matemática usa a turma de quarta e quinta', () => {
  const s = R.clonar(demo);
  s.alunos.push({ id: '902', nome: 'Aluna Mat', serie: '4º ano', plano: 'anual-45-2', contratos: R.contratosDoPlano('anual-45-2', 'aprof-mat'),
    presenca: { seg: null, ter: null, qua: { entrada: 14, saida: 17 }, qui: { entrada: 14, saida: 17 }, sex: null }, situacao: 'novo' });
  const r = R.montarHorario(s, '902');
  const al = R.alocacoesDoAluno(r.estado, '902').filter((x) => x.curso === 'aprof-mat');
  assert.strictEqual(al.length, 2);
  assert.ok(al.every((x) => /^(qua|qui)-/.test(x.slot)));
});

teste('oficina é encaixe: horas que sobram viram oficina (segunda a quinta), sem aviso de excesso', () => {
  const s = R.clonar(demo);
  s.alunos.push({ id: '901', nome: 'Aluno Encaixe', serie: '3º ano', plano: 'anual-13-2', contratos: R.contratosDoPlano('anual-13-2', 'aprof-port'),
    presenca: { seg: { entrada: 14, saida: 18 }, ter: null, qua: { entrada: 14, saida: 18 }, qui: null, sex: null }, situacao: 'novo' });
  const r = R.montarHorario(s, '901', { reforco: true });
  const v = R.validar(r.estado);
  assert.ok(v.ok);
  assert.ok(!v.avisos.some((x) => (x.alunoIds || []).includes('901')));
  const a = aluno('901', r.estado);
  assert.deepStrictEqual(R.pendenciasAluno(r.estado, a).semAtividade, []);
  const ofi = R.alocacoesDoAluno(r.estado, '901').filter((x) => ['leitura', 'socio'].includes(x.curso));
  assert.ok(ofi.length >= 2);
  assert.ok(R.CURSOS_PADRAO.find((c) => c.id === 'leitura').janelas.every((j) => ['seg', 'ter', 'qua', 'qui'].includes(j.dia)));
});

teste('reforço fica livre para a equipe marcar: a montagem não encaixa reforço nem preenche as horas livres', () => {
  const s = R.clonar(demo);
  s.alunos.push({ id: '903', nome: 'Aluno Reforço', serie: '4º ano', plano: 'anual-45-2', contratos: R.contratosDoPlano('anual-45-2', 'aprof-port'),
    presenca: { seg: { entrada: 14, saida: 17 }, ter: null, qua: { entrada: 14, saida: 17 }, qui: null, sex: null }, situacao: 'novo' });
  let r = R.montarHorario(s, '903');
  let al = R.alocacoesDoAluno(r.estado, '903');
  assert.deepStrictEqual([...new Set(al.map((x) => x.curso))], ['aprof-port']);
  assert.ok(r.pendentes.some((x) => x.item === 'reforco-15'));
  // a equipe marca o reforço na quarta, 14h e 15h; depois a montagem completa com oficinas
  r.estado.alocacoes.push({ alunoId: '903', slot: 'qua-14', curso: 'reforco-15' }, { alunoId: '903', slot: 'qua-15', curso: 'reforco-15' });
  r = R.montarHorario(r.estado, '903');
  al = R.alocacoesDoAluno(r.estado, '903');
  assert.strictEqual(al.filter((x) => x.curso === 'reforco-15').length, 2);
  assert.deepStrictEqual(R.pendenciasAluno(r.estado, R.mapaAlunos(r.estado)['903']).semAtividade, []);
  assert.ok(R.validar(r.estado).ok);
});

teste('reforço 1º ao 5º aceita horas separadas; 6º ao 9º só nos dias fixos de cada matéria', () => {
  const a15 = { id: 'r1', nome: 'T', serie: '3º ano', presenca: { seg: { entrada: 14, saida: 18 } }, contratos: [] };
  const s = R.clonar(demo); s.alunos.push(a15);
  assert.strictEqual(R.podeAlocar(s, a15, 'reforco-15', 'seg-14') === null || /lotada/.test(R.podeAlocar(s, a15, 'reforco-15', 'seg-14')), true);
  assert.strictEqual(R.podeAlocar(s, a15, 'reforco-15', 'seg-17'), null);
  const a69 = { id: 'r2', nome: 'T', serie: '7º ano', presenca: { seg: { entrada: 14, saida: 18 }, qui: { entrada: 14, saida: 18 } }, contratos: [] };
  assert.match(R.podeAlocar(s, a69, 'reforco-69-port', 'seg-17'), /não é ofertado/);
  assert.strictEqual(R.podeAlocar(s, a69, 'reforco-69-cien', 'qui-14'), null);
  assert.strictEqual(R.cursoPorId(s, 'reforco-15').sala === R.cursoPorId(s, 'reforco-69-port').sala, false);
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
