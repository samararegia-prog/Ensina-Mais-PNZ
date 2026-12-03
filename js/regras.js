/*
 * Ensalamento — Ensina Mais Turma da Mônica · Center Petrolina
 * Regras: salas, cursos e horários ofertados, pacotes, choques, capacidade,
 * pendências e montagem automática do horário de um aluno.
 * Não mexe na tela. Funciona no navegador (window.Regras) e no Node (testes).
 */
(function (exportar) {
  'use strict';

  /* ---------- calendário ---------- */

  const DIAS = [
    { id: 'seg', nome: 'Segunda-feira', curto: 'Seg' },
    { id: 'ter', nome: 'Terça-feira', curto: 'Ter' },
    { id: 'qua', nome: 'Quarta-feira', curto: 'Qua' },
    { id: 'qui', nome: 'Quinta-feira', curto: 'Qui' },
    { id: 'sex', nome: 'Sexta-feira', curto: 'Sex' },
  ];
  const HORAS = [14, 15, 16, 17]; // blocos de 1h: 14h–15h … 17h–18h
  const ABERTURA = 14;
  const FECHAMENTO = 18;

  const slotId = (dia, hora) => dia + '-' + hora;
  function lerSlot(slot) { const [dia, h] = slot.split('-'); return { dia, hora: Number(h) }; }
  const diaPorId = (id) => DIAS.find((d) => d.id === id);
  const nomeSlot = (slot) => { const { dia, hora } = lerSlot(slot); return diaPorId(dia).curto + ' ' + hora + 'h'; };
  const faixaHora = (hora) => hora + 'h–' + (hora + 1) + 'h';
  const TODOS_SLOTS = DIAS.flatMap((d) => HORAS.map((h) => slotId(d.id, h)));

  /** Agrupa horas seguidas: [14,15,17] → "14h–16h, 17h–18h" */
  function intervalos(horas) {
    const hs = horas.slice().sort((a, b) => a - b);
    const out = [];
    hs.forEach((h) => {
      const u = out[out.length - 1];
      if (u && u[1] === h) u[1] = h + 1; else out.push([h, h + 1]);
    });
    return out.map(([a, b]) => a + 'h–' + b + 'h').join(', ');
  }

  /* ---------- séries ---------- */

  const SERIES = ['Educação Infantil', '1º ano', '2º ano', '3º ano', '4º ano', '5º ano', '6º ano', '7º ano', '8º ano', '9º ano'];
  const FAIXAS = { alfab: 'Educação Infantil', '13': '1º ao 3º ano', '45': '4º e 5º ano', '69': '6º ao 9º ano' };
  const nivel = (serie) => Math.max(0, SERIES.indexOf(serie));
  function faixaDaSerie(serie) {
    const n = nivel(serie);
    if (n === 0) return 'alfab';
    if (n <= 3) return '13';
    if (n <= 5) return '45';
    return '69';
  }

  /* ---------- salas ---------- */

  const SALAS_PADRAO = [
    { id: 'apoio', nome: 'Apoio Escolar', curto: 'Apoio', capacidade: 10, variasAtividades: true,
      descricao: 'Aprofundamento (Português e Matemática) e Programação · aceita turmas juntas' },
    { id: 'alfab', nome: 'Alfabetização', curto: 'Alfabetização', capacidade: 10, variasAtividades: false, descricao: 'Turmas de Alfabetização' },
    { id: 'reforco15', nome: 'Reforço 1º ao 5º', curto: 'Reforço 1º–5º', capacidade: 5, variasAtividades: false,
      descricao: 'Mesas redondas · horários livres, marcados pela equipe' },
    { id: 'reforco69', nome: 'Reforço 6º ao 9º', curto: 'Reforço 6º–9º', capacidade: 5, variasAtividades: true,
      descricao: 'Cadeiras · Português, Matemática e Ciências em dias fixos' },
    { id: 'oficinas', nome: 'Oficinas', curto: 'Oficinas', capacidade: 10, variasAtividades: false,
      descricao: 'Passaporte da Leitura e Oficina Socioemocional' },
    { id: 'robotica', nome: 'Robótica', curto: 'Robótica', capacidade: 10, variasAtividades: false, descricao: 'Robótica' },
    { id: 'brinquedoteca', nome: 'Brinquedoteca', curto: 'Brinquedoteca', capacidade: 10, variasAtividades: false,
      descricao: 'Intervalo: lanche, descanso e espera dos pais' },
  ];

  /* ---------- cursos (Grade de Horários 2027) ---------- */

  const J = (dias, inicio, fim) => dias.map((dia) => ({ dia, inicio, fim }));
  const CURSOS_PADRAO = [
    { id: 'aprof-port', nome: 'Aprofundamento em Português', curto: 'Aprof. Português', sala: 'apoio', cat: 'aprof',
      series: [1, 9], carga: 2, bloco: 2, status: 'definido', janelas: J(['seg', 'ter'], 14, 18), obs: 'Curso Turma da Mônica · segunda e terça, 14h às 18h' },
    { id: 'aprof-mat', nome: 'Aprofundamento em Matemática', curto: 'Aprof. Matemática', sala: 'apoio', cat: 'aprof',
      series: [1, 9], carga: 2, bloco: 2, status: 'definido', janelas: J(['qua', 'qui'], 14, 18), obs: 'Curso Turma da Mônica · quarta e quinta, 14h às 18h' },
    { id: 'alfab', nome: 'Alfabetização', curto: 'Alfabetização', sala: 'alfab', cat: 'alfab',
      series: [0, 2], carga: 2, bloco: 2, status: 'definido', janelas: J(['sex'], 14, 18), obs: 'Sexta · turmas de 14h às 16h ou 16h às 18h' },
    { id: 'prog', nome: 'Programação', curto: 'Programação', sala: 'apoio', cat: 'tec',
      series: [1, 9], carga: 2, bloco: 2, status: 'definido', janelas: J(['sex'], 14, 18), obs: 'Sexta, 14h às 18h' },
    { id: 'robotica', nome: 'Robótica', curto: 'Robótica', sala: 'robotica', cat: 'tec',
      series: [0, 9], carga: 2, bloco: 2, status: 'definido', janelas: J(['ter', 'sex'], 14, 18), obs: 'Terça e sexta, 14h às 18h' },
    { id: 'reforco-15', nome: 'Reforço Escolar 1º ao 5º ano', curto: 'Reforço 1º–5º', sala: 'reforco15', cat: 'reforco',
      series: [0, 5], carga: 2, bloco: 1, status: 'definido', janelas: J(['seg', 'ter', 'qua', 'qui'], 14, 18),
      obs: 'Segunda a quinta, 14h às 18h · horas marcadas pela equipe (podem ser separadas)' },
    { id: 'reforco-69-port', nome: 'Reforço 6º ao 9º · Português', curto: 'Reforço Port. 6º–9º', sala: 'reforco69', cat: 'reforco',
      series: [6, 9], carga: 2, bloco: 1, status: 'definido', janelas: [{ dia: 'seg', inicio: 14, fim: 16 }, { dia: 'ter', inicio: 15, fim: 17 }],
      obs: 'Seg. 14h às 16h ou Ter. 15h às 17h' },
    { id: 'reforco-69-mat', nome: 'Reforço 6º ao 9º · Matemática', curto: 'Reforço Mat. 6º–9º', sala: 'reforco69', cat: 'reforco',
      series: [6, 9], carga: 2, bloco: 1, status: 'definido', janelas: [{ dia: 'qua', inicio: 14, fim: 16 }, { dia: 'qui', inicio: 15, fim: 17 }],
      obs: 'Qua. 14h às 16h ou Qui. 15h às 17h' },
    { id: 'reforco-69-cien', nome: 'Reforço 6º ao 9º · Ciências', curto: 'Reforço Ciências 6º–9º', sala: 'reforco69', cat: 'reforco',
      series: [6, 9], carga: 2, bloco: 1, status: 'definido', janelas: [{ dia: 'qui', inicio: 14, fim: 17 }], obs: 'Quinta, 14h às 17h' },
    { id: 'leitura', nome: 'Passaporte da Leitura', curto: 'Leitura', sala: 'oficinas', cat: 'oficina',
      series: [0, 9], carga: 2, bloco: 1, status: 'definido', janelas: J(['seg', 'ter', 'qua', 'qui'], 14, 18), obs: 'Horário aberto de segunda a quinta, 14h às 18h · encaixe nas horas livres' },
    { id: 'socio', nome: 'Oficina Socioemocional', curto: 'Socioemocional', sala: 'oficinas', cat: 'oficina',
      series: [0, 9], carga: 2, bloco: 1, status: 'definido', janelas: J(['seg', 'ter', 'qua', 'qui'], 14, 18), obs: 'Horário aberto de segunda a quinta, 14h às 18h · encaixe nas horas livres' },
    { id: 'intervalo', nome: 'Intervalo · lanche e descanso', curto: 'Intervalo', sala: 'brinquedoteca', cat: 'intervalo',
      series: [0, 9], carga: 0, bloco: 1, status: 'definido', janelas: J(DIAS.map((d) => d.id), 14, 18),
      obs: 'Brinquedoteca: lanche, descanso e espera dos pais' },
  ];

  /* ---------- itens que podem ser contratados ---------- */

  const ITENS = [
    { id: 'aprof-port', cursos: ['aprof-port'] },
    { id: 'aprof-mat', cursos: ['aprof-mat'] },
    { id: 'alfab', cursos: ['alfab'] },
    { id: 'prog', cursos: ['prog'] },
    { id: 'robotica', cursos: ['robotica'] },
    { id: 'reforco-15', cursos: ['reforco-15'] },
    { id: 'reforco-69-port', cursos: ['reforco-69-port'] },
    { id: 'reforco-69-mat', cursos: ['reforco-69-mat'] },
    { id: 'reforco-69-cien', cursos: ['reforco-69-cien'] },
    { id: 'oficinas', nome: 'Oficinas (Leitura ou Socioemocional)', cursos: ['leitura', 'socio'] },
    { id: 'leitura', cursos: ['leitura'] },
    { id: 'socio', cursos: ['socio'] },
  ];
  const ITEM = Object.fromEntries(ITENS.map((i) => [i.id, i]));
  // Ordem em que a montagem automática encaixa: primeiro os cursos com turma fixa.
  const PRIORIDADE = ['alfab', 'aprof-port', 'aprof-mat', 'prog', 'robotica', 'reforco-69-port', 'reforco-69-mat', 'reforco-69-cien', 'reforco-15', 'leitura', 'socio', 'oficinas'];

  /* ---------- pacotes 2027 (anuais e semestrais) ---------- */
  // APROF = Aprofundamento em Português OU em Matemática, escolhido na matrícula de cada aluno.
  const PLANOS = [
    { id: 'avulso', nome: 'Curso avulso (sem pacote)', faixa: null, turnos: null, itens: [] },
    { id: 'anual-alfab-2', nome: 'Anual · Alfabetização · 2 turnos', faixa: 'alfab', turnos: 2, itens: [['alfab', 2], ['robotica', 2], ['reforco-15', 2]] },
    { id: 'anual-13-2', nome: 'Anual · 1º ao 3º · 2 turnos', faixa: '13', turnos: 2, itens: [['APROF', 2], ['reforco-15', 2], ['oficinas', 2]] },
    { id: 'anual-13-3', nome: 'Anual · 1º ao 3º · 3 turnos', faixa: '13', turnos: 3, itens: [['APROF', 2], ['reforco-15', 3], ['oficinas', 4]] },
    { id: 'anual-13-4', nome: 'Anual · 1º ao 3º · 4 turnos', faixa: '13', turnos: 4, itens: [['APROF', 2], ['robotica', 2], ['reforco-15', 4], ['oficinas', 4]] },
    { id: 'anual-13-5', nome: 'Anual · 1º ao 3º · 5 turnos', faixa: '13', turnos: 5, itens: [['APROF', 2], ['robotica', 2], ['reforco-15', 5], ['oficinas', 6]] },
    { id: 'anual-45-2', nome: 'Anual · 4º e 5º · 2 turnos', faixa: '45', turnos: 2, itens: [['APROF', 2], ['reforco-15', 2], ['oficinas', 2]] },
    { id: 'anual-45-3', nome: 'Anual · 4º e 5º · 3 turnos', faixa: '45', turnos: 3, itens: [['APROF', 2], ['reforco-15', 4], ['oficinas', 3]] },
    { id: 'anual-45-4', nome: 'Anual · 4º e 5º · 4 turnos', faixa: '45', turnos: 4, itens: [['APROF', 2], ['robotica', 2], ['reforco-15', 4], ['oficinas', 4]] },
    { id: 'sem-13-2', nome: 'Semestral · 1º ao 3º · 2 turnos', faixa: '13', turnos: 2, itens: [['reforco-15', 3], ['oficinas', 3]] },
    { id: 'sem-13-3', nome: 'Semestral · 1º ao 3º · 3 turnos', faixa: '13', turnos: 3, itens: [['robotica', 2], ['reforco-15', 4], ['oficinas', 3]] },
    { id: 'sem-45-2', nome: 'Semestral · 4º e 5º · 2 turnos', faixa: '45', turnos: 2, itens: [['reforco-15', 3], ['oficinas', 3]] },
    { id: 'sem-45-3', nome: 'Semestral · 4º e 5º · 3 turnos', faixa: '45', turnos: 3, itens: [['robotica', 2], ['reforco-15', 4], ['oficinas', 3]] },
  ];
  const PLANO = Object.fromEntries(PLANOS.map((p) => [p.id, p]));

  /** Contratos de um pacote, trocando APROF pelo curso escolhido. */
  function contratosDoPlano(planoId, aprof) {
    const p = PLANO[planoId];
    if (!p) return [];
    return p.itens.map(([item, horas]) => ({ item: item === 'APROF' ? (aprof || 'aprof-port') : item, horas }));
  }

  /* ---------- utilitários ---------- */

  const clonar = (o) => JSON.parse(JSON.stringify(o));
  const mapaAlunos = (estado) => Object.fromEntries(estado.alunos.map((a) => [a.id, a]));
  const cursoPorId = (estado, id) => estado.cursos.find((c) => c.id === id);
  const salaPorId = (estado, id) => estado.salas.find((s) => s.id === id);
  function nomeItem(estado, itemId) {
    const it = ITEM[itemId];
    if (!it) return itemId;
    if (it.nome) return it.nome;
    const c = cursoPorId(estado, it.cursos[0]);
    return c ? c.nome : itemId;
  }

  function zonaDoCurso(estado, curso) {
    const sala = salaPorId(estado, curso.sala);
    return sala && sala.zonas ? (curso.zona || sala.zonas[0].id) : '';
  }
  function capacidade(estado, salaId, zonaId) {
    const sala = salaPorId(estado, salaId);
    if (!sala) return 0;
    if (sala.zonas) { const z = sala.zonas.find((x) => x.id === zonaId) || sala.zonas[0]; return Number(z.capacidade) || 0; }
    return Number(sala.capacidade) || 0;
  }
  function nomeLocal(estado, salaId, zonaId) {
    const sala = salaPorId(estado, salaId);
    if (!sala) return salaId;
    if (sala.zonas && zonaId) { const z = sala.zonas.find((x) => x.id === zonaId); return sala.nome + (z ? ' · ' + z.curto : ''); }
    return sala.nome;
  }

  function ofertado(curso, slot) {
    if (!curso || curso.status !== 'definido') return false;
    const { dia, hora } = lerSlot(slot);
    return (curso.janelas || []).some((j) => j.dia === dia && hora >= j.inicio && hora < j.fim);
  }
  const serieOk = (curso, aluno) => { const n = nivel(aluno.serie); return n >= curso.series[0] && n <= curso.series[1]; };
  function presente(aluno, slot) {
    const { dia, hora } = lerSlot(slot);
    const p = aluno.presenca && aluno.presenca[dia];
    return !!p && hora >= p.entrada && hora < p.saida;
  }
  const slotsPresenca = (aluno) => TODOS_SLOTS.filter((s) => presente(aluno, s));

  const alocacoesDoAluno = (estado, alunoId) => estado.alocacoes.filter((a) => a.alunoId === alunoId);
  const alocacaoEm = (estado, alunoId, slot) => estado.alocacoes.filter((a) => a.alunoId === alunoId && a.slot === slot);

  /** Alunos em uma sala (e zona, se houver) num horário. */
  function ocupantes(estado, slot, salaId, zonaId, excluirAluno) {
    const ids = [];
    estado.alocacoes.forEach((a) => {
      if (a.slot !== slot || a.alunoId === excluirAluno) return;
      const c = cursoPorId(estado, a.curso);
      if (!c || c.sala !== salaId) return;
      if (zonaId && zonaDoCurso(estado, c) !== zonaId) return;
      if (!ids.includes(a.alunoId)) ids.push(a.alunoId);
    });
    return ids;
  }
  function cursosNaSala(estado, slot, salaId, excluirAluno) {
    const ids = [];
    estado.alocacoes.forEach((a) => {
      if (a.slot !== slot || a.alunoId === excluirAluno) return;
      const c = cursoPorId(estado, a.curso);
      if (c && c.sala === salaId && !ids.includes(c.id)) ids.push(c.id);
    });
    return ids;
  }

  /**
   * O aluno pode fazer este curso neste horário?
   * null = pode; texto = motivo do bloqueio.
   */
  function podeAlocar(estado, aluno, cursoId, slot) {
    const curso = cursoPorId(estado, cursoId);
    if (!curso) return 'curso não cadastrado';
    if (curso.status !== 'definido') return 'horário do curso ainda a definir';
    if (!ofertado(curso, slot)) return 'não é ofertado neste horário';
    if (!serieOk(curso, aluno)) return 'não atende a série do aluno';
    if (!presente(aluno, slot)) return 'fora dos dias e horários do aluno';
    const outras = alocacaoEm(estado, aluno.id, slot).filter((a) => a.curso !== cursoId);
    if (outras.length) { const c = cursoPorId(estado, outras[0].curso); return 'aluno já está em ' + (c ? c.curto : outras[0].curso); }
    const sala = salaPorId(estado, curso.sala);
    if (sala && !sala.variasAtividades) {
      const outros = cursosNaSala(estado, slot, curso.sala, aluno.id).filter((id) => id !== cursoId);
      if (outros.length) { const c = cursoPorId(estado, outros[0]); return sala.nome + ' ocupada com ' + (c ? c.curto : outros[0]); }
    }
    const zona = zonaDoCurso(estado, curso);
    const n = ocupantes(estado, slot, curso.sala, zona, aluno.id).length;
    const cap = capacidade(estado, curso.sala, zona);
    if (n >= cap) return nomeLocal(estado, curso.sala, zona) + ' lotada (' + n + '/' + cap + ')';
    return null;
  }

  function vagas(estado, cursoId, slot, excluirAluno) {
    const curso = cursoPorId(estado, cursoId);
    if (!curso) return 0;
    const zona = zonaDoCurso(estado, curso);
    return Math.max(0, capacidade(estado, curso.sala, zona) - ocupantes(estado, slot, curso.sala, zona, excluirAluno).length);
  }

  /* ---------- carga contratada x horário ---------- */

  /** Para cada contrato: horas contratadas, horas no horário e em quais horários. */
  function progresso(estado, aluno) {
    const linhas = (aluno.contratos || []).map((c) => ({ item: c.item, nome: nomeItem(estado, c.item), horas: Number(c.horas) || 0, tem: 0, slots: [], cursos: (ITEM[c.item] || { cursos: [c.item] }).cursos }));
    const extras = [];
    let intervalos = [];
    alocacoesDoAluno(estado, aluno.id).slice().sort((a, b) => TODOS_SLOTS.indexOf(a.slot) - TODOS_SLOTS.indexOf(b.slot)).forEach((a) => {
      if (a.curso === 'intervalo') { intervalos.push(a.slot); return; }
      const cand = linhas.filter((l) => l.cursos.includes(a.curso));
      const alvo = cand.find((l) => l.tem < l.horas) || cand[0];
      if (alvo) { alvo.tem += 1; alvo.slots.push(a); } else extras.push(a);
    });
    linhas.forEach((l) => {
      l.falta = Math.max(0, l.horas - l.tem);
      l.sobra = Math.max(0, l.tem - l.horas);
      const cursos = l.cursos.map((id) => cursoPorId(estado, id)).filter(Boolean);
      l.aDefinir = cursos.length > 0 && cursos.every((c) => c.status !== 'definido');
    });
    return { linhas, extras, intervalos };
  }

  function pendenciasAluno(estado, aluno) {
    const p = progresso(estado, aluno);
    const ocupados = new Set(alocacoesDoAluno(estado, aluno.id).map((a) => a.slot));
    const semAtividade = slotsPresenca(aluno).filter((s) => !ocupados.has(s));
    const faltas = p.linhas.filter((l) => l.falta > 0);
    return { semAtividade, faltas, extras: p.extras, total: semAtividade.length + faltas.length };
  }

  /* ---------- validação (bloqueia salvar) ---------- */

  function validar(estado) {
    const erros = [];
    const avisos = [];
    const porCelula = {};
    const porAluno = {};
    const mapa = mapaAlunos(estado);
    const nome = (id) => (mapa[id] ? mapa[id].nome + ' (#' + id + ')' : '#' + id);
    const chave = (slot, sala, zona) => slot + '|' + sala + '|' + (zona || '');
    const marcar = (e) => {
      (e.celulas || []).forEach((k) => { (porCelula[k] = porCelula[k] || []).push(e); });
      (e.alunoIds || []).forEach((id) => { (porAluno[id] = porAluno[id] || []).push(e); });
    };
    const erro = (e) => { erros.push(e); marcar(e); };
    const aviso = (e) => { avisos.push(e); marcar(e); };

    // aluno em duas atividades ao mesmo tempo
    const porAlunoSlot = {};
    estado.alocacoes.forEach((a) => { const k = a.alunoId + '|' + a.slot; (porAlunoSlot[k] = porAlunoSlot[k] || []).push(a); });
    Object.entries(porAlunoSlot).forEach(([k, lista]) => {
      const cursos = [...new Set(lista.map((a) => a.curso))];
      if (cursos.length < 2) return;
      const [alunoId, slot] = k.split('|');
      const cs = cursos.map((id) => cursoPorId(estado, id)).filter(Boolean);
      erro({ tipo: 'choque', slot, alunoIds: [alunoId], celulas: cs.map((c) => chave(slot, c.sala, zonaDoCurso(estado, c))),
        msg: nome(alunoId) + ' está em duas atividades ao mesmo tempo (' + cs.map((c) => c.curto).join(' e ') + ') — ' + nomeSlot(slot) + '.' });
    });

    // cada alocação: curso ofertado, série, dias do aluno
    estado.alocacoes.forEach((a) => {
      const al = mapa[a.alunoId];
      const c = cursoPorId(estado, a.curso);
      if (!al || !c) return;
      const k = chave(a.slot, c.sala, zonaDoCurso(estado, c));
      if (c.status !== 'definido') erro({ tipo: 'a-definir', slot: a.slot, alunoIds: [al.id], celulas: [k], msg: nome(al.id) + ': ' + c.nome + ' ainda não tem horário definido (' + nomeSlot(a.slot) + ').' });
      else if (!ofertado(c, a.slot)) erro({ tipo: 'fora-oferta', slot: a.slot, alunoIds: [al.id], celulas: [k], msg: nome(al.id) + ': ' + c.nome + ' não é ofertado em ' + nomeSlot(a.slot) + '.' });
      if (!serieOk(c, al)) erro({ tipo: 'serie', slot: a.slot, alunoIds: [al.id], celulas: [k], msg: nome(al.id) + ' (' + al.serie + '): ' + c.nome + ' não atende essa série.' });
      if (!presente(al, a.slot)) erro({ tipo: 'presenca', slot: a.slot, alunoIds: [al.id], celulas: [k], msg: nome(al.id) + ': ' + nomeSlot(a.slot) + ' está fora dos dias e horários em que o aluno fica no Center.' });
    });

    // salas: capacidade e duas turmas na mesma sala
    TODOS_SLOTS.forEach((slot) => {
      estado.salas.forEach((sala) => {
        const zonas = sala.zonas ? sala.zonas.map((z) => z.id) : [''];
        zonas.forEach((z) => {
          const n = ocupantes(estado, slot, sala.id, z).length;
          const cap = capacidade(estado, sala.id, z);
          if (n > cap) erro({ tipo: 'capacidade', slot, alunoIds: [], celulas: [chave(slot, sala.id, z)], msg: nomeLocal(estado, sala.id, z) + ' · ' + nomeSlot(slot) + ': ' + n + ' alunos para ' + cap + ' lugares.' });
        });
        if (!sala.variasAtividades) {
          const cs = cursosNaSala(estado, slot, sala.id);
          if (cs.length > 1) erro({ tipo: 'sala-dupla', slot, alunoIds: [], celulas: [chave(slot, sala.id, '')],
            msg: sala.nome + ' · ' + nomeSlot(slot) + ': duas turmas na mesma sala (' + cs.map((id) => (cursoPorId(estado, id) || { curto: id }).curto).join(' e ') + ').' });
        }
      });
    });

    // avisos: curso não contratado, pacote com número de tardes diferente
    estado.alunos.forEach((al) => {
      const p = progresso(estado, al);
      p.extras.forEach((a) => {
        const c = cursoPorId(estado, a.curso);
        aviso({ tipo: 'extra', slot: a.slot, alunoIds: [al.id], celulas: [], msg: nome(al.id) + ': ' + (c ? c.curto : a.curso) + ' em ' + nomeSlot(a.slot) + ' não está entre os cursos contratados.' });
      });
      p.linhas.filter((l) => l.sobra > 0 && !l.cursos.every((id) => (cursoPorId(estado, id) || {}).cat === 'oficina')).forEach((l) => aviso({ tipo: 'sobra', alunoIds: [al.id], celulas: [], msg: nome(al.id) + ': ' + l.nome + ' tem ' + l.tem + 'h no horário para ' + l.horas + 'h contratadas.' }));
      const plano = PLANO[al.plano];
      const dias = DIAS.filter((d) => al.presenca && al.presenca[d.id]).length;
      if (plano && plano.turnos && dias !== plano.turnos) aviso({ tipo: 'turnos', alunoIds: [al.id], celulas: [], msg: nome(al.id) + ': ' + plano.nome + ' prevê ' + plano.turnos + ' tardes, e o aluno vem em ' + dias + '.' });
    });

    return { ok: erros.length === 0, erros, avisos, porCelula, porAluno };
  }

  /* ---------- montagem automática do horário de um aluno ---------- */

  /**
   * Encaixa os cursos contratados nos horários livres em que o aluno está no Center,
   * sem mexer no que já está marcado. Opcionalmente põe as horas livres na Brinquedoteca (intervalo).
   * Devolve um novo estado; não altera o recebido.
   */
  function montarHorario(estado, alunoId, opcoes) {
    // reforco: false → o reforço é marcado pela equipe; enquanto faltar, as horas livres ficam livres para ele.
    const op = Object.assign({ intervalo: true, encaixeOficina: true, reforco: false }, opcoes);
    const s = clonar(estado);
    const aluno = mapaAlunos(s)[alunoId];
    if (!aluno) return { estado: s, novas: [], pendentes: [] };
    const novas = [];
    const pendentes = [];
    const livre = (slot) => presente(aluno, slot) && alocacaoEm(s, alunoId, slot).length === 0;
    const marcar = (cursoId, slot) => { const a = { alunoId, slot, curso: cursoId }; s.alocacoes.push(a); novas.push(a); };

    const p = progresso(s, aluno);
    const cursosOficina = [...new Set(p.linhas.flatMap((l) => l.cursos).filter((id) => (cursoPorId(s, id) || {}).cat === 'oficina'))];
    // Primeiro o curso com menos horários possíveis para este aluno; depois a ordem de prioridade.
    const flex = (l) => slotsPresenca(aluno).filter((sl) => livre(sl) && l.cursos.some((c) => podeAlocar(s, aluno, c, sl) === null)).length;
    p.linhas.forEach((l) => { l.flex = flex(l); });
    // Oficinas ficam por último: são o encaixe das horas que sobram depois do aprofundamento e do reforço.
    const ehOficina = (l) => l.cursos.every((id) => (cursoPorId(s, id) || {}).cat === 'oficina');
    const linhas = p.linhas.slice().sort((x, y) => {
      if (ehOficina(x) !== ehOficina(y)) return ehOficina(x) ? 1 : -1;
      if (x.flex !== y.flex) return x.flex - y.flex;
      const px = PRIORIDADE.indexOf(x.item); const py = PRIORIDADE.indexOf(y.item);
      return (px < 0 ? 99 : px) - (py < 0 ? 99 : py);
    });

    const ehReforco = (l) => l.cursos.every((id) => (cursoPorId(s, id) || {}).cat === 'reforco');
    const reforcoAberto = !op.reforco && p.linhas.some((l) => ehReforco(l) && l.falta > 0);
    linhas.forEach((l) => {
      let falta = l.falta;
      if (falta <= 0) return;
      if (ehReforco(l) && !op.reforco) { pendentes.push({ item: l.item, horas: falta, motivo: 'marque os dias e horários do reforço' }); return; }
      if (reforcoAberto && ehOficina(l)) { pendentes.push({ item: l.item, horas: falta, motivo: 'entra depois que o reforço for marcado' }); return; }
      const cursos = l.cursos.map((id) => cursoPorId(s, id)).filter(Boolean);
      if (cursos.every((c) => c.status !== 'definido')) {
        pendentes.push({ item: l.item, horas: falta, motivo: 'horário de ' + l.nome + ' ainda não definido' });
        return;
      }
      const bloco = Math.max(1, Math.min(...cursos.map((c) => c.bloco || 1)));
      while (falta > 0) {
        let melhor = null;
        for (let tam = Math.min(bloco, falta); tam >= 1 && !melhor; tam--) {
          DIAS.forEach((d) => {
            HORAS.forEach((h0) => {
              const horas = []; for (let h = h0; h < h0 + tam; h++) horas.push(h);
              if (horas[horas.length - 1] > HORAS[HORAS.length - 1]) return;
              const slots = horas.map((h) => slotId(d.id, h));
              if (!slots.every(livre)) return;
              cursos.forEach((c) => {
                if (!slots.every((sl) => podeAlocar(s, aluno, c.id, sl) === null)) return;
                const mesmoDia = alocacoesDoAluno(s, alunoId).filter((a) => lerSlot(a.slot).dia === d.id && l.cursos.includes(a.curso)).length;
                const doDia = alocacoesDoAluno(s, alunoId).filter((a) => lerSlot(a.slot).dia === d.id).length;
                const vg = Math.min(...slots.map((sl) => vagas(s, c.id, sl, alunoId)));
                // espalha pela semana, prefere dias menos cheios, mais vagas e começar cedo
                const score = -mesmoDia * 10 - doDia * 0.5 + vg * 0.05 - (h0 - ABERTURA) * 0.01;
                if (!melhor || score > melhor.score) melhor = { score, slots, curso: c.id };
              });
            });
          });
        }
        if (!melhor) {
          const dias = DIAS.filter((d) => aluno.presenca && aluno.presenca[d.id]).map((d) => d.curto).join(', ') || 'nenhum dia marcado';
          const ofertas = cursos.filter((c) => c.status === 'definido').map((c) => (c.obs || '')).join(' / ');
          pendentes.push({ item: l.item, horas: falta, motivo: 'sem horário livre com vaga nos dias do aluno (' + dias + '). Oferta: ' + ofertas });
          break;
        }
        melhor.slots.forEach((sl) => marcar(melhor.curso, sl));
        falta -= melhor.slots.length;
      }
    });

    if (reforcoAberto) {
      slotsPresenca(aluno).filter(livre).forEach((sl) => pendentes.push({ slot: sl, motivo: 'livre para o reforço' }));
      return { estado: s, novas, pendentes };
    }
    // Intervalo: no máximo um por dia, na hora livre mais perto do meio da tarde (15h–16h).
    DIAS.forEach((d) => {
      const livres = slotsPresenca(aluno).filter((sl) => lerSlot(sl).dia === d.id && livre(sl));
      if (!livres.length) return;
      const jaTem = alocacoesDoAluno(s, alunoId).some((a) => a.curso === 'intervalo' && lerSlot(a.slot).dia === d.id);
      if (op.intervalo && !jaTem) {
        const ordem = livres.slice().sort((a, b) => Math.abs(lerSlot(a).hora - 15.2) - Math.abs(lerSlot(b).hora - 15.2));
        const sl = ordem.find((x) => podeAlocar(s, aluno, 'intervalo', x) === null);
        if (sl) marcar('intervalo', sl);
      }
      // Horas que ainda sobram: encaixe em oficina (se o aluno tem oficinas no contrato).
      if (op.encaixeOficina) {
        livres.filter(livre).forEach((sl) => {
          const opcoes = cursosOficina.slice().sort((a, b) => cursosNaSala(s, sl, (cursoPorId(s, b) || {}).sala).includes(b) - cursosNaSala(s, sl, (cursoPorId(s, a) || {}).sala).includes(a)
            || alocacoesDoAluno(s, alunoId).filter((x) => x.curso === a).length - alocacoesDoAluno(s, alunoId).filter((x) => x.curso === b).length);
          const c = opcoes.find((id) => podeAlocar(s, aluno, id, sl) === null);
          if (c) marcar(c, sl);
        });
      }
      livres.filter(livre).forEach((sl) => pendentes.push({ slot: sl, motivo: 'hora sem atividade' }));
    });
    return { estado: s, novas, pendentes };
  }

  /* ---------- situação das salas ---------- */

  /** Situação de uma sala (ou zona) num horário, para colorir a grade. */
  function situacaoSala(estado, validacao, slot, salaId, zonaId) {
    const k = slot + '|' + salaId + '|' + (zonaId || '');
    const kSala = slot + '|' + salaId + '|';
    if ((validacao.porCelula[k] || []).length || (zonaId && (validacao.porCelula[kSala] || []).length)) return 'erro';
    const cursosOferta = estado.cursos.filter((c) => c.sala === salaId && (!zonaId || zonaDoCurso(estado, c) === zonaId) && ofertado(c, slot));
    const aDefinir = estado.cursos.some((c) => c.sala === salaId && (!zonaId || zonaDoCurso(estado, c) === zonaId) && c.status !== 'definido');
    const n = ocupantes(estado, slot, salaId, zonaId).length;
    if (!cursosOferta.length && !n) return aDefinir ? 'a-definir' : 'sem-oferta';
    if (n >= capacidade(estado, salaId, zonaId)) return 'lotada';
    return n ? 'vaga' : 'livre';
  }

  function estadoInicial() {
    return { versao: 2, rev: 7, salas: clonar(SALAS_PADRAO), cursos: clonar(CURSOS_PADRAO), alunos: [], alocacoes: [], proximoId: 1 };
  }

  Object.assign(exportar, {
    DIAS, HORAS, ABERTURA, FECHAMENTO, TODOS_SLOTS, SERIES, FAIXAS, SALAS_PADRAO, CURSOS_PADRAO, ITENS, ITEM, PLANOS, PLANO,
    slotId, lerSlot, diaPorId, nomeSlot, faixaHora, intervalos, nivel, faixaDaSerie, contratosDoPlano,
    clonar, mapaAlunos, cursoPorId, salaPorId, nomeItem, zonaDoCurso, capacidade, nomeLocal, ofertado, serieOk, presente, slotsPresenca,
    alocacoesDoAluno, alocacaoEm, ocupantes, cursosNaSala, podeAlocar, vagas, progresso, pendenciasAluno, validar, montarHorario,
    situacaoSala, estadoInicial,
  });
})(typeof module !== 'undefined' && module.exports ? module.exports : (window.Regras = {}));
