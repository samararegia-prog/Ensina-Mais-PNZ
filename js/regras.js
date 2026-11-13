/*
 * Escala de Alunos — Ensina Mais Center Petrolina
 * Regras de negócio: grade, capacidade, compatibilidade, validação,
 * rodízio e sugestão de encaixes. Não mexe na tela; recebe e devolve dados.
 * Funciona no navegador (window.Regras) e no Node (require), para os testes.
 */
(function (exportar) {
  'use strict';

  const DIAS = [
    { id: 'seg', nome: 'Segunda-feira', curto: 'Seg' },
    { id: 'ter', nome: 'Terça-feira', curto: 'Ter' },
    { id: 'qua', nome: 'Quarta-feira', curto: 'Qua' },
    { id: 'qui', nome: 'Quinta-feira', curto: 'Qui' },
    { id: 'sex', nome: 'Sexta-feira', curto: 'Sex' },
  ];
  const HORAS = [14, 15, 16, 17];
  const PACOTE = { dias: ['seg', 'ter', 'qua', 'qui'], horas: [14, 15, 16] };

  const SALAS = [
    { id: 'apoio', nome: 'Apoio Escolar', curto: 'Apoio', atividades: ['Português', 'Matemática', 'Alfabetização'] },
    { id: 'reforco', nome: 'Reforço Escolar', curto: 'Reforço', atividades: ['Português', 'Matemática', 'Ciências'] },
    { id: 'oficinas', nome: 'Oficinas', curto: 'Oficinas', atividades: ['Passaporte da Leitura', 'Oficina Socioemocional'] },
    { id: 'brinquedoteca', nome: 'Brinquedoteca', curto: 'Brinquedoteca', atividades: ['Brinquedoteca'] },
    { id: 'robotica', nome: 'Robótica', curto: 'Robótica', atividades: ['Robótica'] },
  ];
  const SALA = Object.fromEntries(SALAS.map((s) => [s.id, s]));

  const CURSOS = [
    { id: 'apoio-port', nome: 'Apoio de Português', atividade: 'Português' },
    { id: 'apoio-mat', nome: 'Apoio de Matemática', atividade: 'Matemática' },
    { id: 'alfab', nome: 'Alfabetização', atividade: 'Alfabetização' },
  ];
  const CURSO = Object.fromEntries(CURSOS.map((c) => [c.id, c]));

  // Atividades que um aluno avulso pode contratar (chave "sala:atividade").
  const CONTRATOS_AVULSO = [];
  SALAS.forEach((s) => {
    if (s.id === 'robotica') return; // Robótica é marcada à parte, para pacote e avulso
    s.atividades.forEach((a) => CONTRATOS_AVULSO.push({
      chave: s.id + ':' + a,
      nome: s.id === 'brinquedoteca' ? 'Brinquedoteca' : s.curto + ' · ' + a,
    }));
  });

  // Categorias usadas nas metas semanais do pacote.
  const CATEGORIAS = [
    { id: 'curso', nome: 'Curso principal', curto: 'Curso' },
    { id: 'reforco', nome: 'Reforço Escolar', curto: 'Reforço' },
    { id: 'leitura', nome: 'Passaporte da Leitura', curto: 'Leitura' },
    { id: 'socio', nome: 'Oficina Socioemocional', curto: 'Socioem.' },
    { id: 'brinquedoteca', nome: 'Brinquedoteca', curto: 'Brinq.' },
    { id: 'robotica', nome: 'Robótica (adicional)', curto: 'Robótica' },
  ];

  const LIMITE_SUBGRUPO_PADRAO = 5;

  /* ---------- horários ---------- */

  const slotId = (dia, hora) => dia + '-' + hora;
  function lerSlot(slot) {
    const [dia, h] = slot.split('-');
    return { dia, hora: Number(h) };
  }
  const diaPorId = (id) => DIAS.find((d) => d.id === id);
  function nomeSlot(slot) {
    const { dia, hora } = lerSlot(slot);
    return diaPorId(dia).curto + ' ' + hora + 'h';
  }
  const faixa = (hora) => hora + 'h–' + (hora + 1) + 'h';
  const TODOS_SLOTS = DIAS.flatMap((d) => HORAS.map((h) => slotId(d.id, h)));
  const SLOTS_PACOTE = PACOTE.dias.flatMap((d) => PACOTE.horas.map((h) => slotId(d, h)));
  const ehSlotPacote = (slot) => SLOTS_PACOTE.includes(slot);

  /* ---------- utilitários ---------- */

  const clonar = (o) => JSON.parse(JSON.stringify(o));
  const mapaAlunos = (estado) => Object.fromEntries(estado.alunos.map((a) => [a.id, a]));

  function oferta(estado, slot, sala) {
    const o = estado.ofertas[slot] && estado.ofertas[slot][sala];
    return o || { status: 'fechada', atividade: '', capacidade: 10, responsavel: '', demo: false };
  }

  function nomeAtividade(salaId, of) {
    if (!of || of.status !== 'aberta') return '';
    return of.atividade;
  }

  /** Alunos (ids únicos) alocados em uma sala/horário. */
  function alunosNaCelula(estado, slot, sala) {
    const ids = [];
    estado.alocacoes.forEach((a) => {
      if (a.slot === slot && a.sala === sala && !ids.includes(a.alunoId)) ids.push(a.alunoId);
    });
    return ids;
  }
  const contagem = (estado, slot, sala) => alunosNaCelula(estado, slot, sala).length;

  function salasDoAluno(estado, alunoId, slot) {
    const s = [];
    estado.alocacoes.forEach((a) => {
      if (a.alunoId === alunoId && a.slot === slot && !s.includes(a.sala)) s.push(a.sala);
    });
    return s;
  }

  function categoria(salaId, atividade) {
    if (salaId === 'apoio') return 'curso';
    if (salaId === 'reforco') return 'reforco';
    if (salaId === 'oficinas') return atividade === 'Passaporte da Leitura' ? 'leitura' : 'socio';
    return salaId; // brinquedoteca, robotica
  }

  /**
   * O aluno pode estar nesta sala neste horário?
   * Devolve null se pode, ou o motivo (texto) se não pode.
   */
  function compat(aluno, salaId, of) {
    if (!of || of.status === 'fechada') return 'sala fechada neste horário';
    if (of.status === 'indefinida' || !of.atividade) return 'atividade ainda não definida neste horário';
    if (salaId === 'robotica') return aluno.robotica ? null : 'Robótica não contratada';
    if (aluno.modalidade === 'pacote') {
      if (salaId === 'apoio') {
        const c = CURSO[aluno.curso];
        if (!c) return 'aluno sem curso principal cadastrado';
        if (c.atividade !== of.atividade) return 'curso contratado é ' + c.nome + ', aqui a atividade é ' + of.atividade;
      }
      return null;
    }
    const chave = salaId + ':' + of.atividade;
    if (!(aluno.contratos || []).includes(chave)) return 'atividade não contratada (' + SALA[salaId].curto + ' · ' + of.atividade + ')';
    return null;
  }

  function rodizioDe(estado, slot, grupo) {
    return (estado.rodizios || []).find((r) => r.slot === slot && r.grupo === grupo) || null;
  }

  function contagemGrupo(estado, mapa, slot, sala, grupo) {
    return alunosNaCelula(estado, slot, sala).filter((id) => {
      const a = mapa[id];
      return a && a.modalidade === 'pacote' && a.grupo === grupo;
    }).length;
  }

  /** Vagas que um aluno ainda encontra na sala (capacidade e limite de rodízio). */
  function vagasPara(estado, mapa, aluno, slot, sala) {
    const of = oferta(estado, slot, sala);
    let vagas = (Number(of.capacidade) || 0) - contagem(estado, slot, sala);
    if (aluno && aluno.modalidade === 'pacote' && aluno.grupo) {
      const r = rodizioDe(estado, slot, aluno.grupo);
      if (r && r.salas.includes(sala)) {
        vagas = Math.min(vagas, r.limite - contagemGrupo(estado, mapa, slot, sala, aluno.grupo));
      }
    }
    return Math.max(0, vagas);
  }

  /* ---------- validação ---------- */

  function validar(estado) {
    const erros = [];
    const avisos = [];
    const porCelula = {};
    const mapa = mapaAlunos(estado);
    const nome = (id) => (mapa[id] ? mapa[id].nome + ' (#' + id + ')' : '#' + id);
    const cel = (slot, sala) => {
      const k = slot + '|' + sala;
      return porCelula[k] || (porCelula[k] = { erros: [], avisos: [] });
    };
    const erro = (e) => { erros.push(e); e.celulas.forEach(([s, sa]) => cel(s, sa).erros.push(e)); };
    const aviso = (e) => { avisos.push(e); e.celulas.forEach(([s, sa]) => cel(s, sa).avisos.push(e)); };

    // 1. Aluno em duas salas no mesmo horário
    const porAlunoSlot = {};
    estado.alocacoes.forEach((a) => {
      const k = a.alunoId + '|' + a.slot;
      (porAlunoSlot[k] = porAlunoSlot[k] || []);
      if (!porAlunoSlot[k].includes(a.sala)) porAlunoSlot[k].push(a.sala);
    });
    Object.entries(porAlunoSlot).forEach(([k, salas]) => {
      if (salas.length < 2) return;
      const [alunoId, slot] = k.split('|');
      erro({
        tipo: 'conflito', slot, alunoIds: [alunoId], celulas: salas.map((s) => [slot, s]),
        msg: nome(alunoId) + ' está em duas salas ao mesmo tempo: ' + salas.map((s) => SALA[s].nome).join(' e ') + ' — ' + nomeSlot(slot) + '.',
      });
    });

    // 2. Cada sala/horário: sala aberta, atividade definida, capacidade, curso contratado
    TODOS_SLOTS.forEach((slot) => {
      SALAS.forEach((sala) => {
        const ids = alunosNaCelula(estado, slot, sala.id);
        const of = oferta(estado, slot, sala.id);
        const onde = sala.nome + ' · ' + nomeSlot(slot);
        if (!ids.length) return;
        if (of.status === 'fechada') {
          erro({ tipo: 'fechada', slot, celulas: [[slot, sala.id]], alunoIds: ids,
            msg: onde + ': sala fechada com ' + ids.length + ' aluno(s) alocado(s).' });
          return;
        }
        if (of.status === 'indefinida' || !of.atividade) {
          erro({ tipo: 'indefinida', slot, celulas: [[slot, sala.id]], alunoIds: ids,
            msg: onde + ': atividade ainda não definida e ' + ids.length + ' aluno(s) alocado(s).' });
          return;
        }
        const cap = Number(of.capacidade) || 0;
        if (ids.length > cap) {
          erro({ tipo: 'capacidade', slot, celulas: [[slot, sala.id]], alunoIds: ids,
            msg: onde + ': ' + ids.length + ' alunos para ' + cap + ' vagas.' });
        }
        ids.forEach((id) => {
          const a = mapa[id];
          if (!a) return;
          const m = compat(a, sala.id, of);
          if (m) erro({ tipo: 'atividade', slot, celulas: [[slot, sala.id]], alunoIds: [id], msg: nome(id) + ' em ' + onde + ': ' + m + '.' });
          else if (a.modalidade === 'avulso' && !(a.disponibilidade || []).includes(slot)) {
            aviso({ tipo: 'disponibilidade', slot, celulas: [[slot, sala.id]], alunoIds: [id], msg: nome(id) + ' em ' + onde + ': fora da disponibilidade cadastrada.' });
          } else if (a.modalidade === 'pacote' && !ehSlotPacote(slot)) {
            aviso({ tipo: 'fora-pacote', slot, celulas: [[slot, sala.id]], alunoIds: [id], msg: nome(id) + ' em ' + onde + ': horário fora do pacote (seg a qui, 14h às 17h).' });
          }
        });
      });
    });

    // 3. Limite do rodízio por subgrupo
    (estado.rodizios || []).forEach((r) => {
      r.salas.forEach((sala) => {
        const n = contagemGrupo(estado, mapa, r.slot, sala, r.grupo);
        if (n > r.limite) {
          erro({ tipo: 'rodizio', slot: r.slot, celulas: [[r.slot, sala]], alunoIds: [],
            msg: SALA[sala].nome + ' · ' + nomeSlot(r.slot) + ': ' + n + ' alunos do ' + r.grupo + ' para o limite de ' + r.limite + ' do rodízio.' });
        }
      });
    });

    // 4. Responsável escalado em duas salas ao mesmo tempo (aviso)
    TODOS_SLOTS.forEach((slot) => {
      const porResp = {};
      SALAS.forEach((sala) => {
        const of = oferta(estado, slot, sala.id);
        const r = (of.responsavel || '').trim();
        if (!r || of.status === 'fechada') return;
        const k = r.toLocaleLowerCase('pt-BR');
        (porResp[k] = porResp[k] || { nome: r, salas: [] }).salas.push(sala.id);
      });
      Object.values(porResp).forEach((p) => {
        if (p.salas.length < 2) return;
        aviso({ tipo: 'responsavel', slot, celulas: p.salas.map((s) => [slot, s]), alunoIds: [],
          msg: p.nome + ' está escalado(a) em ' + p.salas.map((s) => SALA[s].nome).join(' e ') + ' — ' + nomeSlot(slot) + '.' });
      });
    });

    return { ok: erros.length === 0, erros, avisos, porCelula };
  }

  /* ---------- pendências ---------- */

  /** Alunos do pacote sem atividade em um bloco do pacote. */
  function semAlocacao(estado, slot) {
    if (!ehSlotPacote(slot)) return [];
    const ocupados = new Set(estado.alocacoes.filter((a) => a.slot === slot).map((a) => a.alunoId));
    return estado.alunos.filter((a) => a.modalidade === 'pacote' && !ocupados.has(a.id)).map((a) => a.id);
  }

  /** Pendências criadas por rodízio que ainda não foram resolvidas. */
  function pendenciasAtivas(estado) {
    const mapa = mapaAlunos(estado);
    return (estado.pendencias || []).filter((p) => mapa[p.alunoId] && salasDoAluno(estado, p.alunoId, p.slot).length === 0);
  }

  function statusCelula(estado, validacao, slot, sala) {
    const of = oferta(estado, slot, sala);
    const v = validacao.porCelula[slot + '|' + sala];
    if (v && v.erros.length) return 'erro';
    if (of.status === 'fechada') return 'fechada';
    if (of.status === 'indefinida' || !of.atividade) return 'indefinida';
    if (pendenciasAtivas(estado).some((p) => p.slot === slot && p.sala === sala)) return 'pendencia';
    if (contagem(estado, slot, sala) >= (Number(of.capacidade) || 0)) return 'lotada';
    return 'vaga';
  }

  /* ---------- resumo por aluno ---------- */

  function resumoAluno(estado, alunoId) {
    const porCategoria = Object.fromEntries(CATEGORIAS.map((c) => [c.id, 0]));
    const vistos = new Set();
    estado.alocacoes.forEach((a) => {
      if (a.alunoId !== alunoId) return;
      const k = a.slot + '|' + a.sala;
      if (vistos.has(k)) return;
      vistos.add(k);
      const of = oferta(estado, a.slot, a.sala);
      if (of.status !== 'aberta') return;
      porCategoria[categoria(a.sala, of.atividade)] += 1;
    });
    const vazios = SLOTS_PACOTE.filter((s) => salasDoAluno(estado, alunoId, s).length === 0);
    return { porCategoria, blocosPreenchidos: SLOTS_PACOTE.length - vazios.length, semAlocacao: vazios };
  }

  function metas(estado) {
    return Object.assign({ curso: 2, reforco: 3, leitura: 2, socio: 2, brinquedoteca: 3, robotica: 0 }, (estado.config || {}).metas);
  }

  /* ---------- sugestões para um aluno pendente ---------- */

  function sugestoesPara(estado, alunoId, slot, salaOrigem) {
    const mapa = mapaAlunos(estado);
    const aluno = mapa[alunoId];
    if (!aluno) return [];
    const res = [];
    SALAS.forEach((sala) => {
      if (sala.id === salaOrigem) return;
      const of = oferta(estado, slot, sala.id);
      if (compat(aluno, sala.id, of)) return;
      const vagas = vagasPara(estado, mapa, aluno, slot, sala.id);
      if (vagas > 0) res.push({ tipo: 'mesmo-horario', slot, sala: sala.id, atividade: of.atividade, vagas });
    });
    if (salaOrigem) {
      const horarios = aluno.modalidade === 'pacote' ? SLOTS_PACOTE : (aluno.disponibilidade || []);
      let n = 0;
      horarios.forEach((s2) => {
        if (s2 === slot || n >= 3) return;
        const of = oferta(estado, s2, salaOrigem);
        if (compat(aluno, salaOrigem, of)) return;
        const vagas = vagasPara(estado, mapa, aluno, s2, salaOrigem);
        if (vagas > 0) { res.push({ tipo: 'outro-horario', slot: s2, sala: salaOrigem, atividade: of.atividade, vagas }); n++; }
      });
    }
    return res;
  }

  /* ---------- rodízio ---------- */

  /**
   * Organiza um grupo do pacote em um horário.
   * p = { slot, grupo, modo: 'dividir'|'junto', salaA, salaB, limite }
   * Não altera o estado recebido: devolve um novo estado e o relatório.
   */
  function simularRodizio(estado, p) {
    if (p.modo === 'dividir' && p.salaA === p.salaB) {
      return { erro: 'Escolha duas salas diferentes para os subgrupos.' };
    }
    const s = clonar(estado);
    s.rodizios = s.rodizios || [];
    s.pendencias = s.pendencias || [];
    const limite = Number(p.limite) || LIMITE_SUBGRUPO_PADRAO;
    const membros = s.alunos
      .filter((a) => a.modalidade === 'pacote' && a.grupo === p.grupo)
      .sort((a, b) => a.id.localeCompare(b.id));
    if (!membros.length) return { erro: 'Nenhum aluno do pacote está no grupo ' + p.grupo + '.' };
    const ids = new Set(membros.map((m) => m.id));

    // O grupo é reorganizado do zero neste horário.
    s.alocacoes = s.alocacoes.filter((a) => !(a.slot === p.slot && ids.has(a.alunoId)));
    s.pendencias = s.pendencias.filter((x) => !(x.slot === p.slot && ids.has(x.alunoId)));
    s.rodizios = s.rodizios.filter((r) => !(r.slot === p.slot && r.grupo === p.grupo));

    let filas;
    if (p.modo === 'dividir') {
      const A = membros.filter((m) => m.subgrupo === 'A');
      const B = membros.filter((m) => m.subgrupo === 'B');
      membros.filter((m) => m.subgrupo !== 'A' && m.subgrupo !== 'B').forEach((m) => (A.length <= B.length ? A : B).push(m));
      filas = [{ sala: p.salaA, rotulo: p.grupo + '-A', alunos: A }, { sala: p.salaB, rotulo: p.grupo + '-B', alunos: B }];
    } else {
      filas = [{ sala: p.salaA, rotulo: p.grupo, alunos: membros }];
    }

    const alocados = [];
    const pendentes = [];
    const resumo = [];
    filas.forEach((f) => {
      const of = oferta(s, p.slot, f.sala);
      const ocupadas = contagem(s, p.slot, f.sala);
      const vagasReais = Math.max(0, (Number(of.capacidade) || 0) - ocupadas);
      const lim = p.modo === 'dividir' ? Math.min(limite, vagasReais) : vagasReais;
      let colocados = 0;
      f.alunos.forEach((a) => {
        const m = compat(a, f.sala, of);
        if (m) { pendentes.push({ alunoId: a.id, sala: f.sala, motivo: m }); return; }
        if (colocados >= lim) {
          const motivo = (p.modo === 'dividir' && colocados >= limite)
            ? 'limite do rodízio: até ' + limite + ' alunos do ' + p.grupo + ' nesta sala'
            : 'sem vaga: ' + SALA[f.sala].nome + ' já tem ' + ocupadas + ' aluno(s) de outros grupos ou avulsos; cabem ' + vagasReais + ' do ' + p.grupo;
          pendentes.push({ alunoId: a.id, sala: f.sala, motivo });
          return;
        }
        s.alocacoes.push({ alunoId: a.id, slot: p.slot, sala: f.sala });
        alocados.push({ alunoId: a.id, sala: f.sala });
        colocados++;
      });
      resumo.push({ sala: f.sala, rotulo: f.rotulo, atividade: of.atividade, status: of.status, ocupadasAntes: ocupadas, vagasReais, limite: lim, colocados, pedidos: f.alunos.length });
    });

    if (p.modo === 'dividir') {
      s.rodizios.push({ id: 'rod-' + p.slot + '-' + p.grupo, slot: p.slot, grupo: p.grupo, salas: [p.salaA, p.salaB], limite });
    }
    pendentes.forEach((x) => s.pendencias.push({ slot: p.slot, sala: x.sala, alunoId: x.alunoId, motivo: x.motivo }));
    pendentes.forEach((x) => { x.sugestoes = sugestoesPara(s, x.alunoId, p.slot, x.sala); });
    return { estado: s, alocados, pendentes, resumo };
  }

  /* ---------- sugerir encaixes ---------- */

  function diagnostico(estado, mapa, aluno, slot) {
    return SALAS.map((sala) => {
      const of = oferta(estado, slot, sala.id);
      if (of.status === 'fechada') return null;
      const m = compat(aluno, sala.id, of);
      if (m) return sala.curto + ': ' + m;
      const n = contagem(estado, slot, sala.id);
      const cap = Number(of.capacidade) || 0;
      if (n >= cap) return sala.curto + ': lotada (' + n + '/' + cap + ')';
      const r = aluno.grupo && rodizioDe(estado, slot, aluno.grupo);
      if (r && r.salas.includes(sala.id)) return sala.curto + ': limite do rodízio atingido';
      return null;
    }).filter(Boolean).join(' · ');
  }

  /**
   * Preenche horários livres do pacote sem mexer no que já está alocado.
   * Devolve a proposta; quem chama decide se aplica.
   */
  function sugerirEncaixes(estado) {
    const s = clonar(estado);
    const mapa = mapaAlunos(s);
    const meta = metas(s);
    const pacote = s.alunos.filter((a) => a.modalidade === 'pacote');
    const contas = Object.fromEntries(pacote.map((a) => [a.id, resumoAluno(s, a.id).porCategoria]));
    const propostas = [];
    const pendencias = [];
    const faltas = [];

    function opcoes(aluno, slot) {
      const ops = [];
      SALAS.forEach((sala) => {
        const of = oferta(s, slot, sala.id);
        if (compat(aluno, sala.id, of)) return;
        const vagas = vagasPara(s, mapa, aluno, slot, sala.id);
        if (vagas <= 0) return;
        const cat = categoria(sala.id, of.atividade);
        const deficit = cat === 'robotica' ? -1 : (meta[cat] || 0) - contas[aluno.id][cat];
        const colegas = alunosNaCelula(s, slot, sala.id).filter((id) => {
          const c = mapa[id];
          return c && c.grupo === aluno.grupo && c.subgrupo === aluno.subgrupo;
        }).length;
        let score = deficit + (cat === 'curso' && deficit > 0 ? 0.5 : 0) + Math.min(colegas, 5) * 0.05 + vagas * 0.001;
        ops.push({ sala: sala.id, atividade: of.atividade, cat, deficit, score });
      });
      return ops.sort((a, b) => b.score - a.score);
    }

    SLOTS_PACOTE.forEach((slot) => {
      let livres = semAlocacao(s, slot).map((id) => mapa[id]);
      const semVaga = [];
      livres = livres.filter((a) => {
        if ((a.disponibilidade || []).includes(slot)) return true;
        pendencias.push({ alunoId: a.id, slot, motivo: 'fora da disponibilidade cadastrada' });
        return false;
      });
      while (livres.length) {
        // Alunos que já frequentam o Center primeiro; depois os com menos opções úteis.
        const ranking = livres.map((a) => {
          const ops = opcoes(a, slot);
          return { a, ops, uteis: ops.filter((o) => o.deficit > 0).length };
        }).sort((x, y) => {
          const ax = x.a.situacao === 'atual' ? 0 : 1;
          const ay = y.a.situacao === 'atual' ? 0 : 1;
          if (ax !== ay) return ax - ay;
          if (!x.ops.length !== !y.ops.length) return x.ops.length ? 1 : -1;
          if (x.uteis !== y.uteis) return x.uteis - y.uteis;
          return (y.ops[0] ? y.ops[0].score : 0) - (x.ops[0] ? x.ops[0].score : 0);
        });
        const { a, ops } = ranking[0];
        livres = livres.filter((x) => x !== a);
        if (!ops.length) {
          semVaga.push(a.id);
          pendencias.push({ alunoId: a.id, slot, motivo: diagnostico(s, mapa, a, slot) || 'nenhuma sala aberta neste horário' });
          continue;
        }
        const op = ops[0];
        s.alocacoes.push({ alunoId: a.id, slot, sala: op.sala });
        contas[a.id][op.cat] += 1;
        propostas.push({ alunoId: a.id, slot, sala: op.sala, atividade: op.atividade });
      }
      if (semVaga.length) {
        const lotadas = SALAS.map((sala) => {
          const of = oferta(s, slot, sala.id);
          if (of.status !== 'aberta') return null;
          const n = contagem(s, slot, sala.id);
          const cap = Number(of.capacidade) || 0;
          return n >= cap ? sala.nome + ' lotada (' + n + '/' + cap + ')' : null;
        }).filter(Boolean);
        const fechadas = SALAS.filter((sala) => oferta(s, slot, sala.id).status !== 'aberta').map((sala) => sala.nome + (oferta(s, slot, sala.id).status === 'indefinida' ? ' sem atividade definida' : ' fechada'));
        faltas.push({ slot, quantidade: semVaga.length, alunoIds: semVaga, lotadas, fechadas });
      }
    });
    return { propostas, pendencias, faltas, estado: s };
  }

  function aplicarPropostas(estado, propostas) {
    const s = clonar(estado);
    propostas.forEach((p) => {
      if (!s.alocacoes.some((a) => a.alunoId === p.alunoId && a.slot === p.slot && a.sala === p.sala)) {
        s.alocacoes.push({ alunoId: p.alunoId, slot: p.slot, sala: p.sala });
      }
    });
    return s;
  }

  Object.assign(exportar, {
    DIAS, HORAS, PACOTE, SALAS, SALA, CURSOS, CURSO, CONTRATOS_AVULSO, CATEGORIAS, LIMITE_SUBGRUPO_PADRAO,
    TODOS_SLOTS, SLOTS_PACOTE, slotId, lerSlot, nomeSlot, faixa, diaPorId, ehSlotPacote,
    clonar, mapaAlunos, oferta, nomeAtividade, alunosNaCelula, contagem, salasDoAluno, categoria, compat,
    rodizioDe, vagasPara, validar, semAlocacao, pendenciasAtivas, statusCelula, resumoAluno, metas,
    sugestoesPara, simularRodizio, sugerirEncaixes, aplicarPropostas,
  });
})(typeof module !== 'undefined' && module.exports ? module.exports : (window.Regras = {}));
