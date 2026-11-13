/*
 * Escala de Alunos — Ensina Mais Center Petrolina
 * Interface: grade visual, edição manual, rodízio, sugestão de encaixes,
 * cadastros, impressão e exportação. Regras ficam em regras.js.
 */
(function () {
  'use strict';
  const R = window.Regras;
  const D = window.DadosDemo;

  const CH_SALVO = 'escala-ensina-mais-pnz:salvo:v1';
  const CH_RASC = 'escala-ensina-mais-pnz:rascunho:v1';
  const CH_UI = 'escala-ensina-mais-pnz:ui:v1';

  let EMBUTIDO = false; // dentro de um iframe (ex.: visualização online), impressão e download ficam bloqueados
  try { EMBUTIDO = window.self !== window.top; } catch (e) { EMBUTIDO = true; }

  const $ = (s, el) => (el || document).querySelector(s);
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const plural = (n, um, varios) => n + ' ' + (n === 1 ? um : varios);

  function ler(k) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : null; } catch (e) { return null; } }
  function gravar(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* armazenamento indisponível */ } }

  function estadoValido(o) {
    return o && Array.isArray(o.alunos) && o.ofertas && typeof o.ofertas === 'object' && Array.isArray(o.alocacoes);
  }
  function normalizar(o) {
    o.rodizios = o.rodizios || [];
    o.pendencias = o.pendencias || [];
    o.config = o.config || {};
    o.config.metas = R.metas(o);
    o.config.limiteSubgrupo = o.config.limiteSubgrupo || R.LIMITE_SUBGRUPO_PADRAO;
    o.config.grupos = o.config.grupos || ['G1', 'G2'];
    o.proximoId = o.proximoId || (Math.max(0, ...o.alunos.map((a) => Number(a.id) || 0)) + 1);
    return o;
  }

  let salvo = ler(CH_SALVO);
  if (!estadoValido(salvo)) salvo = D.criarDemo();
  salvo = normalizar(salvo);
  let rasc = ler(CH_RASC);
  rasc = estadoValido(rasc) ? normalizar(rasc) : R.clonar(salvo);

  const uiSalva = ler(CH_UI) || {};
  const ui = {
    view: 'grade',
    dia: R.DIAS.some((d) => d.id === uiSalva.dia) ? uiSalva.dia : 'seg',
    diaSalas: 'seg',
    editar: false,
    sel: [],          // [{alunoId, slot, sala|null}]
    destaque: [],     // [[slot, sala]]
    explica: null,
    filtro: 'todos',
    busca: '',
  };

  let val = R.validar(rasc);
  let mapa = R.mapaAlunos(rasc);
  let NOMES = {};
  let HOMON = {};

  /* ---------- estado ---------- */

  const sujo = () => JSON.stringify(rasc) !== JSON.stringify(salvo);
  function persistir() { gravar(CH_RASC, rasc); }
  function mudar(fn) { fn(rasc); persistir(); render(); }
  function substituir(novo) { rasc = normalizar(novo); persistir(); render(); }

  function salvar() {
    const v = R.validar(rasc);
    if (!v.ok) { toast('Salvamento bloqueado: corrija ' + plural(v.erros.length, 'erro', 'erros') + ' listados no topo da grade.'); irPara('grade'); return; }
    salvo = R.clonar(rasc);
    gravar(CH_SALVO, salvo);
    persistir();
    render();
    toast('Escala salva neste navegador.');
  }
  function descartar() {
    rasc = R.clonar(salvo);
    ui.sel = [];
    persistir();
    render();
    toast('Alterações descartadas. A grade voltou à última versão salva.');
  }

  /* ---------- nomes ---------- */

  function calcularNomes() {
    const abrev = (a) => {
      const p = a.nome.trim().split(/\s+/);
      return p.length > 1 ? p[0] + ' ' + p[p.length - 1][0] + '.' : p[0];
    };
    const contAbrev = {};
    HOMON = {};
    rasc.alunos.forEach((a) => {
      const k = abrev(a);
      contAbrev[k] = (contAbrev[k] || 0) + 1;
      HOMON[a.nome] = (HOMON[a.nome] || 0) + 1;
    });
    NOMES = {};
    rasc.alunos.forEach((a) => {
      let n = abrev(a);
      if (contAbrev[n] > 1) {
        const p = a.nome.trim().split(/\s+/);
        n = p.length > 2 ? p[0] + ' ' + p[1] + ' ' + p[p.length - 1][0] + '.' : a.nome;
      }
      if (HOMON[a.nome] > 1) n += ' #' + a.id;
      NOMES[a.id] = n;
    });
  }
  const nomeCompleto = (a) => a.nome + (HOMON[a.nome] > 1 ? ' (#' + a.id + ')' : '');
  const rotuloGrupo = (a) => (a.modalidade === 'pacote' ? (a.grupo || 'sem grupo') + (a.subgrupo ? '-' + a.subgrupo : '') : 'Avulso');
  const classeGrupo = (a) => (a.modalidade === 'avulso' ? 'av' : a.grupo === 'G1' ? 'g1' : a.grupo === 'G2' ? 'g2' : 'gx');
  function descricaoAluno(a) {
    if (a.modalidade === 'pacote') return 'Pacote ' + rotuloGrupo(a) + ' · ' + (R.CURSO[a.curso] ? R.CURSO[a.curso].nome : 'sem curso');
    const c = (a.contratos || []).map((k) => (R.CONTRATOS_AVULSO.find((x) => x.chave === k) || { nome: k }).nome);
    if (a.robotica) c.push('Robótica');
    return 'Avulso · ' + (c.join(', ') || 'sem atividade contratada');
  }

  /* ---------- textos de células ---------- */

  function rotuloAtividade(salaId, of) {
    if (of.status === 'fechada') return 'Sala fechada';
    if (of.status === 'indefinida' || !of.atividade) return 'Atividade a definir';
    if (salaId === 'brinquedoteca') return 'Atividade supervisionada';
    if (salaId === 'robotica') return 'Adicional contratado';
    return of.atividade;
  }

  function chip(a, slot, sala, extra) {
    const selecionado = ui.sel.some((s) => s.alunoId === a.id && s.slot === slot && s.sala === sala);
    const conflito = sala && R.salasDoAluno(rasc, a.id, slot).length > 1;
    const suf = a.modalidade === 'avulso' ? 'av' : (a.subgrupo || '');
    const cls = ['chip', extra === 'sem' ? 'sem' : classeGrupo(a), selecionado ? 'sel' : '', conflito ? 'conflito' : ''].join(' ');
    const titulo = nomeCompleto(a) + ' · #' + a.id + ' · ' + descricaoAluno(a) + (conflito ? ' · EM DUAS SALAS NESTE HORÁRIO' : '');
    return '<button type="button" class="' + cls + '" data-acao="chip" data-aluno="' + esc(a.id) + '" data-slot="' + slot + '" data-sala="' + (sala || '') + '"' +
      (ui.editar ? ' draggable="true"' : '') + ' title="' + esc(titulo) + '" aria-pressed="' + selecionado + '">' +
      esc(NOMES[a.id]) + (suf ? '<small>' + esc(suf) + '</small>' : '') + '</button>';
  }

  function celula(slot, salaId) {
    const of = R.oferta(rasc, slot, salaId);
    const ids = R.alunosNaCelula(rasc, slot, salaId);
    const st = R.statusCelula(rasc, val, slot, salaId);
    const vc = val.porCelula[slot + '|' + salaId] || { erros: [], avisos: [] };
    const cap = Number(of.capacidade) || 0;
    const destaque = ui.destaque.some(([s, sa]) => s === slot && sa === salaId);
    const rods = (rasc.rodizios || []).filter((r) => r.slot === slot && r.salas.includes(salaId));
    const pend = R.pendenciasAtivas(rasc).filter((p) => p.slot === slot && p.sala === salaId);

    let h = '<td class="cel st-' + st + (destaque ? ' destaque' : '') + '" data-slot="' + slot + '" data-sala="' + salaId + '" data-alvo="1">';
    h += '<div class="cel-topo"><span class="atv">' + esc(rotuloAtividade(salaId, of)) + '</span>';
    if (of.status !== 'fechada' || ids.length) h += '<span class="cont" title="alunos / capacidade">' + ids.length + '/' + cap + '</span>';
    h += '</div><div class="cel-meta">';
    if (of.responsavel && of.status !== 'fechada') h += '<span>' + esc(of.responsavel) + '</span>';
    if (of.demo) h += '<span class="tag demo" title="Horário da grade de demonstração">demo</span>';
    rods.forEach((r) => { h += '<span class="tag rod" title="Rodízio: até ' + r.limite + ' alunos do ' + esc(r.grupo) + ' nesta sala">Rodízio ' + esc(r.grupo) + ' ≤' + r.limite + '</span>'; });
    h += '</div>';
    if (ids.length) h += '<div class="chips">' + ids.map((id) => (mapa[id] ? chip(mapa[id], slot, salaId) : '')).join('') + '</div>';
    if (vc.erros.length) {
      h += '<div class="cel-msg">' + vc.erros.slice(0, 2).map((e) => esc(msgCurta(e))).join('<br>') + (vc.erros.length > 2 ? '<br>+' + (vc.erros.length - 2) + ' erro(s)' : '') + '</div>';
    }
    if (pend.length) h += '<div class="cel-msg pend">' + plural(pend.length, 'pendente', 'pendentes') + ': ' + pend.map((p) => esc(NOMES[p.alunoId])).join(', ') + '</div>';
    vc.avisos.filter((a) => a.tipo === 'responsavel').slice(0, 1).forEach(() => { h += '<div class="cel-msg pend">Responsável em duas salas</div>'; });
    if (ui.editar) {
      h += '<div class="cel-acoes">';
      if (ui.sel.length) h += '<button type="button" class="btn peq primario" data-acao="mover-aqui" data-slot="' + slot + '" data-sala="' + salaId + '">Mover para cá (' + ui.sel.length + ')</button>';
      if (of.status !== 'fechada') h += '<button type="button" class="btn peq" data-acao="add-aluno" data-slot="' + slot + '" data-sala="' + salaId + '">+ Aluno</button>';
      if (ids.length) h += '<button type="button" class="btn peq" data-acao="sel-cel" data-slot="' + slot + '" data-sala="' + salaId + '">Selecionar todos</button>';
      h += '</div>';
    }
    return h + '</td>';
  }

  function msgCurta(e) {
    if (e.tipo === 'conflito') return (NOMES[e.alunoIds[0]] || '') + ' em duas salas';
    if (e.tipo === 'capacidade') return 'Acima da capacidade';
    if (e.tipo === 'fechada') return 'Sala fechada com alunos';
    if (e.tipo === 'indefinida') return 'Atividade não definida';
    if (e.tipo === 'rodizio') return 'Passa do limite do rodízio';
    if (e.tipo === 'atividade') return (NOMES[e.alunoIds[0]] || '') + ': atividade incompatível';
    return e.msg;
  }

  function celulaSem(slot) {
    if (!R.ehSlotPacote(slot)) return '<td class="col-sem-cel"><span class="mudo">Fora do horário do pacote</span></td>';
    const ids = R.semAlocacao(rasc, slot);
    if (!ids.length) return '<td class="col-sem-cel" data-slot="' + slot + '"><span class="meta-ok">Todos do pacote alocados</span></td>';
    return '<td class="col-sem-cel tem" data-slot="' + slot + '"><h4>Sem alocação (' + ids.length + ')</h4><div class="chips">' +
      ids.map((id) => chip(mapa[id], slot, null, 'sem')).join('') + '</div></td>';
  }

  /* ---------- tela: grade ---------- */

  function contagensDia(dia) {
    const slots = R.HORAS.map((h) => R.slotId(dia, h));
    const erros = val.erros.filter((e) => slots.includes(e.slot)).length;
    const pend = slots.reduce((n, s) => n + R.semAlocacao(rasc, s).length, 0);
    return { erros, pend };
  }

  function viewGrade() {
    const dia = R.diaPorId(ui.dia);
    let h = '<section class="controle"><div class="dias" role="group" aria-label="Dia da semana">';
    R.DIAS.forEach((d) => {
      const c = contagensDia(d.id);
      h += '<button type="button" class="dia-btn" data-acao="dia" data-dia="' + d.id + '" aria-pressed="' + (d.id === ui.dia) + '">' + d.nome.replace('-feira', '') +
        (c.erros ? '<span class="bolinha erro" title="erros">' + c.erros + '</span>' : '') +
        (c.pend ? '<span class="bolinha pend" title="alunos-horário sem alocação">' + c.pend + '</span>' : '') + '</button>';
    });
    h += '</div><div class="acoes">' +
      '<button type="button" class="btn ' + (ui.editar ? 'ativo' : '') + '" data-acao="editar" aria-pressed="' + ui.editar + '">' + (ui.editar ? 'Edição ligada' : 'Editar grade') + '</button>' +
      '<button type="button" class="btn" data-acao="rodizio">Rodízio do grupo</button>' +
      '<button type="button" class="btn" data-acao="sugerir">Sugerir encaixes</button>' +
      '<button type="button" class="btn" data-acao="imprimir-grade">Imprimir grade do dia</button>' +
      '</div></section>';

    h += '<section class="demos" aria-label="Situações de teste"><strong>Situações de teste:</strong>' +
      '<button type="button" class="btn peq" data-acao="demo1">1 · Rodízio 5 + 5 válido</button>' +
      '<button type="button" class="btn peq" data-acao="demo2">2 · Aluno em duas salas</button>' +
      '<button type="button" class="btn peq" data-acao="demo3">3 · Reforço com 7 avulsos</button>' +
      '<span>Horários marcados <span class="tag demo">demo</span> são apenas demonstração.</span></section>';

    if (ui.explica) {
      h += '<section class="explica"><div class="cabeca"><h3>' + esc(ui.explica.titulo) + '</h3><button type="button" class="btn peq" data-acao="fechar-explica">Fechar</button></div>' +
        ui.explica.paragrafos.map((p) => '<p>' + p + '</p>').join('') + '</section>';
    }

    h += alertasHTML();

    h += '<div class="legenda" aria-label="Legenda">' +
      '<span class="vaga"><i></i>Com vaga</span><span class="lotada"><i></i>Lotada</span><span class="pendencia"><i></i>Com pendência</span>' +
      '<span class="erro"><i></i>Erro (bloqueia salvar)</span><span class="indefinida"><i></i>Atividade a definir</span><span class="fechada"><i></i>Sala fechada</span>' +
      '<span><span class="chip g1">G1</span><span class="chip g2">G2</span><span class="chip av">Avulso<small>av</small></span> letra = subgrupo</span>' +
      '</div>';

    h += '<div class="tabela-wrap"><table class="grade"><caption class="mudo" style="caption-side:top;text-align:left;padding:8px 10px">' + esc(dia.nome) +
      (ui.editar ? ' · Edição ligada: clique nos nomes para selecionar, depois em “Mover para cá”, ou arraste.' : ' · Clique em um nome para ver a rotina da semana.') + '</caption><thead><tr><th class="hora">Horário</th>';
    R.SALAS.forEach((s) => { h += '<th>' + esc(s.nome) + '<small>' + esc(s.atividades.join(' · ')) + '</small></th>'; });
    h += '<th class="col-sem">Pacote<small>alunos sem alocação</small></th></tr></thead><tbody>';
    R.HORAS.forEach((hora) => {
      const slot = R.slotId(ui.dia, hora);
      const pac = R.ehSlotPacote(slot);
      h += '<tr><th class="hora" scope="row">' + R.faixa(hora) + '<small class="' + (pac ? '' : 'fora') + '">' + (pac ? 'Pacote' : 'Só avulsos') + '</small></th>';
      R.SALAS.forEach((s) => { h += celula(slot, s.id); });
      h += celulaSem(slot) + '</tr>';
    });
    h += '</tbody></table></div>';
    return h;
  }

  function alertasHTML() {
    const blocos = [];
    if (val.erros.length) {
      blocos.push('<div class="alerta erro"><h3>' + plural(val.erros.length, 'erro bloqueia', 'erros bloqueiam') + ' o salvamento</h3><ul>' +
        val.erros.map((e) => '<li>' + esc(e.msg) + ' <button type="button" class="link" data-acao="ir" data-celulas="' + esc(JSON.stringify(e.celulas)) + '">ver</button></li>').join('') + '</ul></div>');
    }
    if (val.avisos.length) {
      blocos.push('<div class="alerta aviso"><h3>' + plural(val.avisos.length, 'aviso', 'avisos') + ' <span class="mudo" style="font-weight:400">(não bloqueiam)</span></h3><ul>' +
        val.avisos.map((e) => '<li>' + esc(e.msg) + ' <button type="button" class="link" data-acao="ir" data-celulas="' + esc(JSON.stringify(e.celulas)) + '">ver</button></li>').join('') + '</ul></div>');
    }
    const slotsDia = R.HORAS.map((hh) => R.slotId(ui.dia, hh));
    const pa = R.pendenciasAtivas(rasc).filter((p) => slotsDia.includes(p.slot));
    const idsPa = new Set(pa.map((p) => p.alunoId + '|' + p.slot));
    const itens = [];
    pa.forEach((p) => {
      const sug = R.sugestoesPara(rasc, p.alunoId, p.slot, p.sala);
      const mesmo = sug.filter((s) => s.tipo === 'mesmo-horario');
      const outro = sug.filter((s) => s.tipo === 'outro-horario');
      itens.push('<li><strong>' + esc(NOMES[p.alunoId]) + '</strong> — ' + R.nomeSlot(p.slot) + ', ' + esc(R.SALA[p.sala].nome) + ': ' + esc(p.motivo) + '.' +
        (mesmo.length ? '<div class="sugestoes">' + mesmo.map((s) => '<button type="button" class="btn peq" data-acao="encaixar" data-aluno="' + p.alunoId + '" data-slot="' + s.slot + '" data-sala="' + s.sala + '">Encaixar em ' + esc(R.SALA[s.sala].curto) + ' · ' + esc(s.atividade) + ' (' + s.vagas + ' vaga' + (s.vagas > 1 ? 's' : '') + ')</button>').join('') + '</div>' : '<div>Nenhuma sala com vaga compatível neste horário.</div>') +
        (outro.length ? '<div>Se preferir trocar o horário, ' + esc(R.SALA[p.sala].curto) + ' tem vaga em: ' + outro.map((s) => R.nomeSlot(s.slot) + ' (' + esc(s.atividade) + ', ' + s.vagas + ')').join('; ') + '.</div>' : '') +
        '</li>');
    });
    slotsDia.forEach((s) => {
      const ids = R.semAlocacao(rasc, s).filter((id) => !idsPa.has(id + '|' + s));
      if (ids.length) itens.push('<li>' + R.nomeSlot(s) + ': ' + plural(ids.length, 'aluno do pacote', 'alunos do pacote') + ' sem alocação (' + ids.map((id) => esc(NOMES[id])).join(', ') + ').</li>');
    });
    if (itens.length) {
      blocos.push('<div class="alerta pend"><h3>Pendências de ' + esc(R.diaPorId(ui.dia).nome) + '</h3><ul>' + itens.join('') + '</ul>' +
        '<div class="sugestoes"><button type="button" class="btn peq" data-acao="sugerir">Sugerir encaixes para a semana</button></div></div>');
    }
    if (!blocos.length) blocos.push('<div class="alerta ok"><h3>Sem erros nem pendências</h3>Todos os alunos do pacote têm atividade neste dia e a grade pode ser salva.</div>');
    return '<section class="alertas">' + blocos.join('') + '</section>';
  }

  /* ---------- tela: alunos ---------- */

  function resumoMetasHTML(id) {
    const r = R.resumoAluno(rasc, id);
    const m = R.metas(rasc);
    return R.CATEGORIAS.filter((c) => c.id !== 'robotica').map((c) => {
      const tem = r.porCategoria[c.id];
      const meta = m[c.id] || 0;
      const cls = tem === meta ? 'meta-ok' : tem < meta ? 'meta-falta' : 'meta-sobra';
      return '<span class="' + cls + '" title="' + esc(c.nome) + ': ' + tem + ' de ' + meta + 'h">' + esc(c.curto) + ' ' + tem + '/' + meta + '</span>';
    }).join(' · ') + (r.porCategoria.robotica ? ' · Robótica ' + r.porCategoria.robotica : '');
  }

  function viewAlunos() {
    const total = rasc.alunos.length;
    const nPac = rasc.alunos.filter((a) => a.modalidade === 'pacote').length;
    const busca = ui.busca.trim().toLocaleLowerCase('pt-BR');
    const lista = rasc.alunos.filter((a) => {
      if (ui.filtro === 'pacote' && a.modalidade !== 'pacote') return false;
      if (ui.filtro === 'avulso' && a.modalidade !== 'avulso') return false;
      if (/^G/.test(ui.filtro) && a.grupo !== ui.filtro) return false;
      if (busca && !(a.nome.toLocaleLowerCase('pt-BR').includes(busca) || a.id.includes(busca))) return false;
      return true;
    }).sort((a, b) => a.id.localeCompare(b.id));

    let h = '<section class="cartao"><div class="cabeca"><div><h2>Alunos</h2><p>' + plural(total, 'aluno', 'alunos') + ': ' + nPac + ' no pacote e ' + (total - nPac) +
      ' avulsos. O número (#) é o identificador interno e diferencia alunos com o mesmo nome. Cadastre primeiro quem já frequenta o Center; a sugestão de encaixes atende essas pessoas antes dos novos.</p></div>' +
      '<button type="button" class="btn primario" data-acao="novo-aluno">Novo aluno</button></div></section>';
    h += '<section class="cartao"><div class="filtros"><label class="campo"><span>Mostrar</span><select id="filtro-alunos" data-ui="filtro">' +
      [['todos', 'Todos'], ['pacote', 'Pacote'], ['avulso', 'Avulsos']].concat(rasc.config.grupos.map((g) => [g, 'Grupo ' + g]))
        .map(([v, t]) => '<option value="' + esc(v) + '"' + (ui.filtro === v ? ' selected' : '') + '>' + esc(t) + '</option>').join('') +
      '</select></label><label class="campo"><span>Buscar por nome ou #</span><input type="search" id="busca-alunos" data-ui="busca" value="' + esc(ui.busca) + '" placeholder="Ex.: Lucas ou 025"></label></div>';
    h += '<div class="tab-simples-wrap" style="margin-top:12px"><table class="simples"><thead><tr><th>#</th><th>Nome</th><th>Série / faixa</th><th>Modalidade</th><th>Curso ou atividades</th><th>Grupo</th><th>Situação</th><th class="num">Blocos do pacote</th><th>Atividades na semana (tem/meta)</th><th></th></tr></thead><tbody>';
    lista.forEach((a) => {
      const r = R.resumoAluno(rasc, a.id);
      const pac = a.modalidade === 'pacote';
      h += '<tr><td class="num">' + esc(a.id) + '</td><td><button type="button" class="link" data-acao="rotina" data-aluno="' + esc(a.id) + '">' + esc(a.nome) + '</button>' + (HOMON[a.nome] > 1 ? ' <span class="tag">mesmo nome</span>' : '') + (a.demo ? ' <span class="tag demo">demo</span>' : '') + '</td>' +
        '<td>' + esc(a.serie) + '</td><td><span class="pilula ' + a.modalidade + '">' + (pac ? 'Pacote' : 'Avulso') + '</span></td>' +
        '<td>' + esc(descricaoAluno(a).replace(/^(Pacote [^·]+· |Avulso · )/, '')) + '</td>' +
        '<td>' + (pac ? esc(rotuloGrupo(a)) : '—') + '</td><td>' + (a.situacao === 'novo' ? 'Novo' : 'Já frequenta') + '</td>' +
        '<td class="num ' + (pac ? (r.blocosPreenchidos === 12 ? 'meta-ok' : 'meta-falta') : '') + '">' + (pac ? r.blocosPreenchidos + '/12' : '—') + '</td>' +
        '<td style="font-size:.82rem">' + (pac ? resumoMetasHTML(a.id) : esc(plural(rasc.alocacoes.filter((x) => x.alunoId === a.id).length, 'horário', 'horários'))) + '</td>' +
        '<td><button type="button" class="btn peq" data-acao="editar-aluno" data-aluno="' + esc(a.id) + '">Editar</button></td></tr>';
    });
    if (!lista.length) h += '<tr><td colspan="10" class="mudo">Nenhum aluno encontrado com esse filtro.</td></tr>';
    h += '</tbody></table></div></section>';
    return h;
  }

  /* ---------- tela: salas e atividades ---------- */

  function viewSalas() {
    let h = '<section class="cartao"><div class="cabeca"><div><h2>Salas e atividades</h2><p>Defina, para cada sala e horário, se ela está aberta, fechada ou com atividade a definir, qual atividade é oferecida, a capacidade e, se quiser, o responsável. ' +
      'Um curso só pode ser marcado na grade onde ele estiver cadastrado aqui. Horários com a caixa “demo” marcada vieram da grade de exemplo.</p></div></div></section>';
    h += '<section class="cartao"><div class="controle"><div class="dias" role="group" aria-label="Dia da semana">';
    R.DIAS.forEach((d) => { h += '<button type="button" class="dia-btn" data-acao="dia-salas" data-dia="' + d.id + '" aria-pressed="' + (d.id === ui.diaSalas) + '">' + d.nome.replace('-feira', '') + '</button>'; });
    h += '</div><div class="acoes"><button type="button" class="btn" data-acao="tirar-demo-dia">Marcar este dia como grade real</button></div></div>';
    h += '<div class="tab-simples-wrap" style="margin-top:12px"><table class="simples ofertas-tab"><thead><tr><th>Horário</th>' + R.SALAS.map((s) => '<th>' + esc(s.nome) + '</th>').join('') + '</tr></thead><tbody>';
    R.HORAS.forEach((hora) => {
      const slot = R.slotId(ui.diaSalas, hora);
      h += '<tr><th scope="row">' + R.faixa(hora) + '</th>';
      R.SALAS.forEach((s) => {
        const of = R.oferta(rasc, slot, s.id);
        const id = 'of-' + slot + '-' + s.id;
        const n = R.contagem(rasc, slot, s.id);
        h += '<td><div class="oferta-ed">' +
          '<select id="' + id + '-st" aria-label="Situação" data-oferta="status" data-slot="' + slot + '" data-sala="' + s.id + '">' +
          [['aberta', 'Aberta'], ['indefinida', 'Atividade a definir'], ['fechada', 'Fechada']].map(([v, t]) => '<option value="' + v + '"' + (of.status === v ? ' selected' : '') + '>' + t + '</option>').join('') + '</select>' +
          '<select id="' + id + '-atv" aria-label="Atividade" data-oferta="atividade" data-slot="' + slot + '" data-sala="' + s.id + '"' + (of.status !== 'aberta' ? ' disabled' : '') + '>' +
          '<option value="">— escolher —</option>' + s.atividades.map((a) => '<option' + (of.atividade === a ? ' selected' : '') + '>' + esc(a) + '</option>').join('') + '</select>' +
          '<div class="linha2"><label>Vagas <input id="' + id + '-cap" type="number" min="0" max="40" value="' + esc(of.capacidade) + '" data-oferta="capacidade" data-slot="' + slot + '" data-sala="' + s.id + '"></label>' +
          '<span class="mudo num">' + n + ' alocado' + (n === 1 ? '' : 's') + '</span>' +
          '<label><input id="' + id + '-demo" type="checkbox" data-oferta="demo" data-slot="' + slot + '" data-sala="' + s.id + '"' + (of.demo ? ' checked' : '') + '> demo</label></div>' +
          '<input id="' + id + '-resp" type="text" placeholder="Responsável (opcional)" value="' + esc(of.responsavel) + '" data-oferta="responsavel" data-slot="' + slot + '" data-sala="' + s.id + '">' +
          '</div></td>';
      });
      h += '</tr>';
    });
    h += '</tbody></table></div><p class="nota">As mudanças entram no rascunho. Se uma sala for fechada ou mudar de atividade com alunos já alocados, a grade mostra o erro e o salvamento fica bloqueado até você ajustar.</p></section>';
    return h;
  }

  /* ---------- tela: metas ---------- */

  function viewMetas() {
    const m = R.metas(rasc);
    const cats = R.CATEGORIAS.filter((c) => c.id !== 'robotica');
    const soma = cats.reduce((n, c) => n + (Number(m[c.id]) || 0), 0);
    let h = '<section class="cartao"><div class="cabeca"><div><h2>Metas semanais do pacote</h2><p>Cada aluno do pacote tem 12 blocos por semana (segunda a quinta, das 14h às 17h). O curso principal começa com 2h semanais; as demais metas são ajustáveis. Robótica é adicional e não entra na conta.</p></div></div>' +
      '<div class="filtros" style="margin-top:12px">' +
      cats.map((c) => '<label class="campo"><span>' + esc(c.nome) + ' (h)</span><input type="number" min="0" max="12" id="meta-' + c.id + '" data-meta="' + c.id + '" value="' + (Number(m[c.id]) || 0) + '"></label>').join('') +
      '<label class="campo"><span>Limite por subgrupo no rodízio</span><input type="number" min="1" max="10" id="meta-limite" data-config="limiteSubgrupo" value="' + rasc.config.limiteSubgrupo + '"></label>' +
      '</div><p class="' + (soma === 12 ? 'meta-ok' : 'meta-falta') + '">Total das metas: ' + soma + ' de 12 blocos.' + (soma !== 12 ? ' Ajuste para fechar 12.' : '') + '</p>' +
      '<p class="nota">Grupos do pacote: ' + rasc.config.grupos.map(esc).join(', ') + ' <button type="button" class="btn peq" data-acao="novo-grupo">Adicionar grupo</button></p></section>';

    h += '<section class="cartao"><h3>Quanto cada aluno do pacote já tem</h3><div class="tab-simples-wrap" style="margin-top:10px"><table class="simples"><thead><tr><th>#</th><th>Aluno</th><th>Grupo</th><th>Curso</th>' +
      cats.map((c) => '<th class="num">' + esc(c.curto) + '</th>').join('') + '<th class="num">Robótica</th><th class="num">Blocos</th><th>Sem alocação</th></tr></thead><tbody>';
    rasc.alunos.filter((a) => a.modalidade === 'pacote').sort((a, b) => a.id.localeCompare(b.id)).forEach((a) => {
      const r = R.resumoAluno(rasc, a.id);
      h += '<tr><td>' + esc(a.id) + '</td><td><button type="button" class="link" data-acao="rotina" data-aluno="' + esc(a.id) + '">' + esc(nomeCompleto(a)) + '</button></td><td>' + esc(rotuloGrupo(a)) + '</td><td>' + esc(R.CURSO[a.curso] ? R.CURSO[a.curso].nome : '—') + '</td>' +
        cats.map((c) => {
          const tem = r.porCategoria[c.id];
          const meta = Number(m[c.id]) || 0;
          return '<td class="num ' + (tem === meta ? 'meta-ok' : tem < meta ? 'meta-falta' : 'meta-sobra') + '">' + tem + '/' + meta + '</td>';
        }).join('') +
        '<td class="num">' + (r.porCategoria.robotica || '—') + '</td><td class="num ' + (r.blocosPreenchidos === 12 ? 'meta-ok' : 'meta-falta') + '">' + r.blocosPreenchidos + '/12</td>' +
        '<td>' + (r.semAlocacao.length ? r.semAlocacao.map(R.nomeSlot).join(', ') : '—') + '</td></tr>';
    });
    h += '</tbody></table></div><p class="nota"><span class="meta-ok">Verde</span>: meta atingida · <span class="meta-falta">laranja</span>: falta · <span class="meta-sobra">azul</span>: acima da meta.</p></section>';
    return h;
  }

  /* ---------- barra de salvar e seleção ---------- */

  function renderBarra() {
    const b = $('#barra-salvar');
    const s = sujo();
    b.className = 'barra-salvar' + (s ? ' sujo' : '') + (!val.ok ? ' bloqueado' : '');
    const estado = !val.ok ? 'Salvamento bloqueado: ' + plural(val.erros.length, 'erro', 'erros') : s ? 'Alterações não salvas' : 'Tudo salvo';
    b.innerHTML = '<span class="estado">' + estado + '</span><span class="mudo">Protótipo: os dados ficam só neste navegador.</span>' +
      '<div class="acoes-salvar">' +
      '<button type="button" class="btn peq" data-acao="exportar-json">Exportar backup</button>' +
      '<button type="button" class="btn peq" data-acao="importar-json">Importar backup</button>' +
      '<button type="button" class="btn peq" data-acao="restaurar-demo">Restaurar demonstração</button>' +
      (s ? '<button type="button" class="btn peq" data-acao="descartar">Descartar alterações</button>' : '') +
      '<button type="button" class="btn peq primario" data-acao="salvar"' + (!s || !val.ok ? ' disabled' : '') + ' title="' + (!val.ok ? 'Corrija os erros para salvar' : '') + '">Salvar</button>' +
      '</div>';
  }

  function renderSelbar() {
    let bar = $('#selbar');
    if (!(ui.view === 'grade' && ui.editar && ui.sel.length)) { if (bar) bar.remove(); return; }
    if (!bar) { bar = document.createElement('div'); bar.id = 'selbar'; bar.className = 'selbar'; document.body.appendChild(bar); }
    const n = ui.sel.length;
    const podeTrocar = n === 2 && !(ui.sel[0].slot === ui.sel[1].slot && ui.sel[0].sala === ui.sel[1].sala);
    bar.innerHTML = '<strong>' + plural(n, 'aluno selecionado', 'alunos selecionados') + '</strong><span>Escolha “Mover para cá” na sala e horário de destino.</span>' +
      (podeTrocar ? '<button type="button" class="btn" data-acao="trocar">Trocar os dois de lugar</button>' : '') +
      (ui.sel.some((s) => s.sala) ? '<button type="button" class="btn" data-acao="remover-sel">Tirar da sala</button>' : '') +
      (n === 1 ? '<button type="button" class="btn" data-acao="rotina" data-aluno="' + esc(ui.sel[0].alunoId) + '">Ver rotina</button>' : '') +
      '<button type="button" class="btn primario" data-acao="limpar-sel">Limpar seleção</button>';
  }

  /* ---------- render ---------- */

  function render() {
    val = R.validar(rasc);
    mapa = R.mapaAlunos(rasc);
    calcularNomes();
    renderBarra();
    document.querySelectorAll('.abas a').forEach((a) => {
      if (a.dataset.view === ui.view) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    });
    const app = $('#app');
    const foco = document.activeElement && document.activeElement.id;
    const views = { grade: viewGrade, alunos: viewAlunos, salas: viewSalas, metas: viewMetas };
    app.innerHTML = (views[ui.view] || viewGrade)();
    if (foco && foco !== 'app') {
      const el = document.getElementById(foco);
      if (el && app.contains(el)) {
        el.focus();
        if (el.setSelectionRange && el.type === 'search') { const l = el.value.length; el.setSelectionRange(l, l); }
      }
    }
    renderSelbar();
    gravar(CH_UI, { dia: ui.dia });
  }

  function irPara(view) {
    if (location.hash !== '#' + view) location.hash = view;
    else { ui.view = view; render(); }
  }

  function lerHash() {
    const v = location.hash.replace('#', '');
    ui.view = ['grade', 'alunos', 'salas', 'metas'].includes(v) ? v : 'grade';
    ui.sel = [];
    render();
  }

  /* ---------- toast e modal ---------- */

  let toastTimer = null;
  function toast(msg) {
    const t = $('#toast');
    t.textContent = msg;
    t.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { t.hidden = true; }, 4200);
  }

  let aoFecharModal = null;
  function abrirModal(html, opcoes) {
    const m = $('#modal');
    const caixa = $('.modal-caixa', m);
    caixa.className = 'modal-caixa' + (opcoes && opcoes.estreito ? ' estreito' : '');
    $('#modal-corpo').innerHTML = html;
    m.hidden = false;
    aoFecharModal = (opcoes && opcoes.aoFechar) || null;
    const primeiro = caixa.querySelector('input, select, button:not([data-acao="fechar-modal"])');
    if (primeiro) primeiro.focus();
  }
  function fecharModal() {
    $('#modal').hidden = true;
    $('#modal-corpo').innerHTML = '';
    if (aoFecharModal) { const f = aoFecharModal; aoFecharModal = null; f(); }
  }
  const cabModal = (titulo, sub) => '<div class="modal-cab"><div><h2 id="modal-titulo">' + titulo + '</h2>' + (sub ? '<p>' + sub + '</p>' : '') + '</div>' +
    '<button type="button" class="btn peq" data-acao="fechar-modal" aria-label="Fechar">Fechar</button></div>';

  /* ---------- rotina individual ---------- */

  function linhasRotina(a) {
    const linhas = [];
    R.DIAS.forEach((d) => R.HORAS.forEach((h) => {
      const slot = R.slotId(d.id, h);
      const salas = R.salasDoAluno(rasc, a.id, slot);
      if (salas.length) {
        salas.forEach((s) => { const of = R.oferta(rasc, slot, s); linhas.push({ dia: d.nome, hora: R.faixa(h), sala: R.SALA[s].nome, atividade: of.atividade || 'a definir', conflito: salas.length > 1 }); });
      } else if (a.modalidade === 'pacote' && R.ehSlotPacote(slot)) {
        linhas.push({ dia: d.nome, hora: R.faixa(h), sala: 'Sem alocação', atividade: '', conflito: false });
      }
    }));
    return linhas;
  }

  function tabelaRotina(a, paraImpressao) {
    let h = '<table class="' + (paraImpressao ? '' : 'simples ') + 'rotina"><thead><tr><th>Horário</th>' + R.DIAS.map((d) => '<th>' + d.nome.replace('-feira', '') + '</th>').join('') + '</tr></thead><tbody>';
    R.HORAS.forEach((hora) => {
      h += '<tr><th scope="row">' + R.faixa(hora) + '</th>';
      R.DIAS.forEach((d) => {
        const slot = R.slotId(d.id, hora);
        const salas = R.salasDoAluno(rasc, a.id, slot);
        if (salas.length) {
          h += '<td' + (salas.length > 1 ? ' class="sem"' : '') + '>' + salas.map((s) => {
            const of = R.oferta(rasc, slot, s);
            return '<strong>' + esc(R.SALA[s].nome) + '</strong><small>' + esc(s === 'brinquedoteca' ? 'Atividade supervisionada' : (of.atividade || 'a definir')) + '</small>';
          }).join('') + (salas.length > 1 ? '<small>Em duas salas: corrigir</small>' : '') + '</td>';
        } else if (a.modalidade === 'pacote' && R.ehSlotPacote(slot)) {
          h += '<td class="sem">Sem alocação</td>';
        } else {
          h += '<td class="fora">—</td>';
        }
      });
      h += '</tr>';
    });
    return h + '</tbody></table>';
  }

  function abrirRotina(id) {
    const a = mapa[id];
    if (!a) return;
    const r = R.resumoAluno(rasc, id);
    const m = R.metas(rasc);
    let h = cabModal(esc(nomeCompleto(a)), '#' + esc(a.id) + ' · ' + esc(a.serie || 'série não informada') + ' · ' + esc(descricaoAluno(a)) + (a.robotica ? ' · Robótica contratada' : '') + ' · ' + (a.situacao === 'novo' ? 'aluno novo' : 'já frequenta o Center'));
    h += '<div class="tab-simples-wrap">' + tabelaRotina(a) + '</div>';
    if (a.modalidade === 'pacote') {
      h += '<h3 style="margin-top:14px">Atividades na semana</h3><div class="tab-simples-wrap"><table class="simples"><thead><tr><th>Atividade</th><th class="num">Tem</th><th class="num">Meta</th><th>Situação</th></tr></thead><tbody>' +
        R.CATEGORIAS.map((c) => {
          const tem = r.porCategoria[c.id];
          if (c.id === 'robotica') return tem ? '<tr><td>' + c.nome + '</td><td class="num">' + tem + 'h</td><td class="num">—</td><td>adicional</td></tr>' : '';
          const meta = Number(m[c.id]) || 0;
          const st = tem === meta ? '<span class="meta-ok">ok</span>' : tem < meta ? '<span class="meta-falta">faltam ' + (meta - tem) + 'h</span>' : '<span class="meta-sobra">' + (tem - meta) + 'h acima</span>';
          return '<tr><td>' + (c.id === 'curso' && R.CURSO[a.curso] ? R.CURSO[a.curso].nome : c.nome) + '</td><td class="num">' + tem + 'h</td><td class="num">' + meta + 'h</td><td>' + st + '</td></tr>';
        }).join('') + '</tbody></table></div>' +
        '<p class="' + (r.blocosPreenchidos === 12 ? 'meta-ok' : 'meta-falta') + '">' + r.blocosPreenchidos + ' de 12 blocos do pacote preenchidos' + (r.semAlocacao.length ? ' · sem alocação: ' + r.semAlocacao.map(R.nomeSlot).join(', ') : '') + '.</p>';
    } else {
      h += '<p class="nota">Disponibilidade cadastrada: ' + ((a.disponibilidade || []).map(R.nomeSlot).join(', ') || 'nenhuma') + '.</p>';
    }
    h += '<div class="modal-rod">';
    if (EMBUTIDO) h += '<span class="caixa-nota">Nesta visualização o navegador bloqueia impressão e download. Abra o arquivo index.html do projeto no navegador para imprimir ou baixar; aqui você pode copiar a rotina em texto.</span>';
    h += '<button type="button" class="btn" data-acao="editar-aluno" data-aluno="' + esc(a.id) + '">Editar cadastro</button>' +
      '<button type="button" class="btn" data-acao="copiar-rotina" data-aluno="' + esc(a.id) + '">Copiar rotina em texto</button>' +
      (EMBUTIDO ? '' : '<button type="button" class="btn" data-acao="csv-rotina" data-aluno="' + esc(a.id) + '">Baixar planilha (CSV)</button>' +
        '<button type="button" class="btn primario" data-acao="imprimir-rotina" data-aluno="' + esc(a.id) + '">Imprimir rotina</button>') + '</div>';
    abrirModal(h);
  }

  function textoRotina(a) {
    const linhas = linhasRotina(a);
    let t = 'Rotina semanal — ' + nomeCompleto(a) + ' (#' + a.id + ')\n' + descricaoAluno(a) + '\nEnsina Mais Center Petrolina\n';
    let diaAtual = '';
    linhas.forEach((l) => {
      if (l.dia !== diaAtual) { t += '\n' + l.dia + '\n'; diaAtual = l.dia; }
      t += '  ' + l.hora + '  ' + l.sala + (l.atividade && l.atividade !== l.sala ? ' — ' + l.atividade : '') + (l.conflito ? ' (CONFLITO)' : '') + '\n';
    });
    return t;
  }

  function baixar(nome, conteudo, tipo) {
    try {
      const blob = new Blob([conteudo], { type: tipo });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = nome;
      document.body.appendChild(link);
      link.click();
      setTimeout(() => { URL.revokeObjectURL(url); link.remove(); }, 500);
    } catch (e) {
      toast('Não foi possível baixar o arquivo neste navegador.');
    }
  }

  function copiar(texto, msg) {
    const fallback = () => {
      abrirModal(cabModal('Copiar texto', 'Selecione e copie (Ctrl+C).') + '<textarea id="copia-texto" rows="16" style="width:100%">' + esc(texto) + '</textarea>');
      const ta = $('#copia-texto'); if (ta) { ta.focus(); ta.select(); }
    };
    try {
      navigator.clipboard.writeText(texto).then(() => toast(msg), fallback);
    } catch (e) { fallback(); }
  }

  const arquivoSeguro = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^\w-]+/g, '-').toLowerCase();

  /* ---------- impressão ---------- */

  function imprimir(html) {
    if (EMBUTIDO) { toast('A impressão fica bloqueada nesta visualização. Abra o index.html do projeto no navegador para imprimir.'); return; }
    const area = $('#impressao');
    area.innerHTML = html;
    const limpar = () => { area.innerHTML = ''; window.removeEventListener('afterprint', limpar); };
    window.addEventListener('afterprint', limpar);
    window.print();
  }

  function htmlImpressaoGrade() {
    const dia = R.diaPorId(ui.dia);
    const temDemo = R.HORAS.some((h) => R.SALAS.some((s) => R.oferta(rasc, R.slotId(ui.dia, h), s.id).demo)) || rasc.alunos.some((a) => a.demo);
    let h = '<h1>Grade de ' + esc(dia.nome) + ' — Ensina Mais Center Petrolina</h1><p class="sub">Impresso em ' + new Date().toLocaleDateString('pt-BR') +
      (sujo() ? ' · inclui alterações ainda não salvas' : '') + (temDemo ? ' · DEMONSTRAÇÃO: nomes e horários fictícios' : '') + '</p>';
    h += '<table><thead><tr><th style="width:20mm">Horário</th>' + R.SALAS.map((s) => '<th>' + esc(s.nome) + '</th>').join('') + '<th style="width:34mm">Pacote sem alocação</th></tr></thead><tbody>';
    R.HORAS.forEach((hora) => {
      const slot = R.slotId(ui.dia, hora);
      h += '<tr><th>' + R.faixa(hora) + '</th>';
      R.SALAS.forEach((s) => {
        const of = R.oferta(rasc, slot, s.id);
        const ids = R.alunosNaCelula(rasc, slot, s.id);
        const cls = of.status === 'fechada' ? 'fechada' : of.status === 'indefinida' ? 'indefinida' : '';
        h += '<td class="' + cls + '"><span class="atv">' + esc(rotuloAtividade(s.id, of)) + (of.status !== 'fechada' || ids.length ? ' · ' + ids.length + '/' + (Number(of.capacidade) || 0) : '') + (of.demo ? ' · demo' : '') + '</span>' +
          (of.responsavel && of.status !== 'fechada' ? '<span>' + esc(of.responsavel) + '</span>' : '') +
          (ids.length ? '<div class="nomes">' + ids.map((id) => esc(mapa[id] ? nomeCompleto(mapa[id]) + (mapa[id].modalidade === 'avulso' ? ' (av)' : ' (' + rotuloGrupo(mapa[id]) + ')') : id)).join(' · ') + '</div>' : '') + '</td>';
      });
      const sem = R.semAlocacao(rasc, slot);
      h += '<td class="sem">' + (R.ehSlotPacote(slot) ? (sem.length ? sem.map((id) => esc(nomeCompleto(mapa[id]))).join(' · ') : 'Todos alocados') : '—') + '</td></tr>';
    });
    h += '</tbody></table><p class="rodape">(av) = aluno avulso · G1-A, G2-B… = grupo e subgrupo do pacote · capacidade = alunos/vagas.' + (val.erros.length ? ' Atenção: esta grade tem ' + plural(val.erros.length, 'erro', 'erros') + ' de validação.' : '') + '</p>';
    return h;
  }

  /* ---------- seleção e movimentação ---------- */

  function alternarSel(alunoId, slot, sala) {
    const i = ui.sel.findIndex((s) => s.alunoId === alunoId && s.slot === slot && s.sala === sala);
    if (i >= 0) ui.sel.splice(i, 1); else ui.sel.push({ alunoId, slot, sala });
    render();
  }

  function removerAlocacao(s, alunoId, slot, sala) {
    const i = s.alocacoes.findIndex((a) => a.alunoId === alunoId && a.slot === slot && a.sala === sala);
    if (i >= 0) s.alocacoes.splice(i, 1);
  }
  function adicionarAlocacao(s, alunoId, slot, sala) {
    if (!s.alocacoes.some((a) => a.alunoId === alunoId && a.slot === slot && a.sala === sala)) s.alocacoes.push({ alunoId, slot, sala });
  }

  function mover(itens, slot, sala) {
    mudar((s) => {
      itens.forEach((it) => {
        if (it.sala) removerAlocacao(s, it.alunoId, it.slot, it.sala);
        adicionarAlocacao(s, it.alunoId, slot, sala);
      });
    });
    ui.sel = [];
    render();
    const v = val;
    toast(plural(itens.length, 'aluno movido', 'alunos movidos') + ' para ' + R.SALA[sala].nome + ' · ' + R.nomeSlot(slot) + '.' + (v.ok ? '' : ' Há erros: o salvamento está bloqueado.'));
  }

  function trocar() {
    const [a, b] = ui.sel;
    mudar((s) => {
      if (a.sala) removerAlocacao(s, a.alunoId, a.slot, a.sala);
      if (b.sala) removerAlocacao(s, b.alunoId, b.slot, b.sala);
      if (b.sala) adicionarAlocacao(s, a.alunoId, b.slot, b.sala);
      if (a.sala) adicionarAlocacao(s, b.alunoId, a.slot, a.sala);
    });
    ui.sel = [];
    render();
    toast('Troca feita: ' + NOMES[a.alunoId] + ' ↔ ' + NOMES[b.alunoId] + '.');
  }

  /* ---------- escolher aluno para uma sala ---------- */

  function abrirEscolhaAluno(slot, salaId) {
    const of = R.oferta(rasc, slot, salaId);
    const h = cabModal('Adicionar aluno', esc(R.SALA[salaId].nome) + ' · ' + R.nomeSlot(slot) + ' · ' + esc(rotuloAtividade(salaId, of)) + ' · ' + R.contagem(rasc, slot, salaId) + '/' + (Number(of.capacidade) || 0)) +
      '<label class="campo"><span>Buscar por nome ou #</span><input type="search" id="busca-escolha" autocomplete="off" placeholder="Digite para filtrar"></label>' +
      '<p class="nota">Alunos compatíveis e livres neste horário aparecem primeiro. Você pode escolher qualquer um: se houver conflito, a grade mostra o erro e bloqueia o salvamento.</p>' +
      '<div class="lista-escolha" id="lista-escolha"></div>';
    abrirModal(h, { estreito: true });
    const desenhar = () => {
      const q = ($('#busca-escolha').value || '').trim().toLocaleLowerCase('pt-BR');
      const itens = rasc.alunos.filter((a) => !q || a.nome.toLocaleLowerCase('pt-BR').includes(q) || a.id.includes(q)).map((a) => {
        const aqui = R.salasDoAluno(rasc, a.id, slot);
        const motivo = R.compat(a, salaId, of);
        let st; let cls; let ordem;
        if (aqui.includes(salaId)) { st = 'já está nesta sala'; cls = ''; ordem = 4; }
        else if (aqui.length) { st = 'já está em ' + aqui.map((s) => R.SALA[s].nome).join(' e ') + ' neste horário: vai gerar conflito'; cls = 'ruim'; ordem = 3; }
        else if (motivo) { st = 'incompatível: ' + motivo; cls = 'ruim'; ordem = 2; }
        else { st = 'livre e compatível'; cls = 'bom'; ordem = a.modalidade === 'pacote' ? 0 : 1; }
        return { a, st, cls, ordem, ja: aqui.includes(salaId) };
      }).sort((x, y) => x.ordem - y.ordem || x.a.nome.localeCompare(y.a.nome, 'pt-BR'));
      $('#lista-escolha').innerHTML = itens.map((it) => '<button type="button" data-acao="escolher-aluno" data-aluno="' + esc(it.a.id) + '" data-slot="' + slot + '" data-sala="' + salaId + '"' + (it.ja ? ' disabled' : '') + '>' +
        '<span><strong>' + esc(it.a.nome) + '</strong> <span class="mudo">#' + esc(it.a.id) + ' · ' + esc(rotuloGrupo(it.a)) + '</span></span><span class="st ' + it.cls + '">' + esc(it.st) + '</span></button>').join('') ||
        '<p class="mudo">Nenhum aluno encontrado.</p>';
    };
    $('#busca-escolha').addEventListener('input', desenhar);
    desenhar();
  }

  /* ---------- rodízio ---------- */

  let rodForm = null;
  let rodPrevia = null;

  function abrirRodizio(pre) {
    rodForm = Object.assign({
      slot: R.slotId(ui.dia === 'sex' ? 'seg' : ui.dia, 14), grupo: rasc.config.grupos[0] || 'G1', modo: 'dividir',
      salaA: 'brinquedoteca', salaB: 'reforco', limite: rasc.config.limiteSubgrupo, inverter: false,
    }, pre || {});
    const opSlots = R.DIAS.map((d) => '<optgroup label="' + d.nome + '">' + R.HORAS.map((h) => {
      const s = R.slotId(d.id, h);
      return '<option value="' + s + '"' + (s === rodForm.slot ? ' selected' : '') + '>' + R.nomeSlot(s) + ' (' + R.faixa(h) + ')</option>';
    }).join('') + '</optgroup>').join('');
    const opSalas = (v) => R.SALAS.map((s) => '<option value="' + s.id + '"' + (s.id === v ? ' selected' : '') + '>' + esc(s.nome) + '</option>').join('');
    const h = cabModal('Rodízio do grupo', 'Organiza um grupo do pacote em um horário. O grupo é reorganizado do zero naquele horário; quem não couber fica pendente com sugestão de encaixe.') +
      '<form id="form-rodizio" class="form"><div class="linha">' +
      '<label class="campo"><span>Horário</span><select id="rod-slot" name="slot">' + opSlots + '</select></label>' +
      '<label class="campo"><span>Grupo</span><select id="rod-grupo" name="grupo">' + rasc.config.grupos.map((g) => '<option' + (g === rodForm.grupo ? ' selected' : '') + '>' + esc(g) + '</option>').join('') + '</select></label>' +
      '<label class="campo"><span>Como organizar</span><select id="rod-modo" name="modo"><option value="dividir"' + (rodForm.modo === 'dividir' ? ' selected' : '') + '>Dividir em dois subgrupos</option><option value="junto"' + (rodForm.modo === 'junto' ? ' selected' : '') + '>Grupo inteiro em uma sala</option></select></label>' +
      '</div><div class="linha">' +
      '<label class="campo"><span id="rod-rot-a">' + (rodForm.modo === 'dividir' ? 'Sala do subgrupo A' : 'Sala do grupo') + '</span><select id="rod-sala-a" name="salaA">' + opSalas(rodForm.salaA) + '</select></label>' +
      '<label class="campo" id="rod-campo-b"' + (rodForm.modo === 'dividir' ? '' : ' hidden') + '><span>Sala do subgrupo B</span><select id="rod-sala-b" name="salaB">' + opSalas(rodForm.salaB) + '</select></label>' +
      '<label class="campo" id="rod-campo-lim"' + (rodForm.modo === 'dividir' ? '' : ' hidden') + '><span>Até quantos do grupo por sala</span><input type="number" id="rod-limite" name="limite" min="1" max="10" value="' + rodForm.limite + '"></label>' +
      '</div><label id="rod-campo-inv"' + (rodForm.modo === 'dividir' ? '' : ' hidden') + '><input type="checkbox" id="rod-inverter" name="inverter"' + (rodForm.inverter ? ' checked' : '') + '> Trocar os subgrupos de sala no horário seguinte</label>' +
      '</form><div id="rod-previa" style="margin-top:12px"></div>' +
      '<div class="modal-rod"><button type="button" class="btn" data-acao="fechar-modal">Cancelar</button><button type="button" class="btn primario" id="rod-aplicar" data-acao="aplicar-rodizio">Aplicar ao rascunho</button></div>';
    abrirModal(h);
    const form = $('#form-rodizio');
    const atualizar = () => {
      rodForm.slot = form.slot.value;
      rodForm.grupo = form.grupo.value;
      rodForm.modo = form.modo.value;
      rodForm.salaA = form.salaA.value;
      rodForm.salaB = form.salaB.value;
      rodForm.limite = Number(form.limite.value) || rasc.config.limiteSubgrupo;
      rodForm.inverter = form.inverter.checked;
      const div = rodForm.modo === 'dividir';
      $('#rod-campo-b').hidden = !div;
      $('#rod-campo-lim').hidden = !div;
      $('#rod-campo-inv').hidden = !div;
      $('#rod-rot-a').textContent = div ? 'Sala do subgrupo A' : 'Sala do grupo';
      desenharPreviaRodizio();
    };
    form.addEventListener('change', atualizar);
    form.addEventListener('input', atualizar);
    form.addEventListener('submit', (e) => e.preventDefault());
    desenharPreviaRodizio();
  }

  function blocoResultado(r, slot) {
    let h = '<h3>' + R.nomeSlot(slot) + ' (' + R.faixa(R.lerSlot(slot).hora) + ')</h3><div class="tab-simples-wrap"><table class="simples"><thead><tr><th>Para</th><th>Sala</th><th>Atividade</th><th class="num">Já ocupadas</th><th class="num">Vagas reais</th><th class="num">Cabem do grupo</th><th class="num">Alocados</th></tr></thead><tbody>' +
      r.resumo.map((x) => '<tr><td>' + esc(x.rotulo) + ' (' + x.pedidos + ')</td><td>' + esc(R.SALA[x.sala].nome) + '</td><td>' + esc(x.status === 'aberta' ? x.atividade : x.status === 'fechada' ? 'sala fechada' : 'a definir') + '</td><td class="num">' + x.ocupadasAntes + '</td><td class="num">' + x.vagasReais + '</td><td class="num">' + x.limite + '</td><td class="num"><strong>' + x.colocados + '</strong></td></tr>').join('') +
      '</tbody></table></div>';
    r.resumo.forEach((x) => {
      const nomes = r.alocados.filter((a) => a.sala === x.sala).map((a) => NOMES[a.alunoId]);
      if (nomes.length) h += '<p style="margin:6px 0"><strong>' + esc(R.SALA[x.sala].nome) + ':</strong> ' + nomes.map(esc).join(', ') + '</p>';
    });
    if (r.pendentes.length) {
      h += '<div class="alerta pend" style="margin-top:8px"><h3>' + plural(r.pendentes.length, 'pendente', 'pendentes') + '</h3><ul>' + r.pendentes.map((p) => {
        const mesmo = p.sugestoes.filter((s) => s.tipo === 'mesmo-horario');
        const outro = p.sugestoes.filter((s) => s.tipo === 'outro-horario');
        return '<li><strong>' + esc(NOMES[p.alunoId]) + '</strong> (' + esc(R.SALA[p.sala].curto) + '): ' + esc(p.motivo) + '.' +
          '<br>Sugestão: ' + (mesmo.length ? 'mesmo horário em ' + mesmo.map((s) => R.SALA[s.sala].curto + ' · ' + s.atividade + ' (' + s.vagas + ' vaga' + (s.vagas > 1 ? 's' : '') + ')').map(esc).join(' ou ') : 'nenhuma sala compatível com vaga neste horário') +
          (outro.length ? '; ou ' + esc(R.SALA[p.sala].curto) + ' em outro horário: ' + outro.map((s) => R.nomeSlot(s.slot) + ' (' + s.vagas + ')').join(', ') : '') + '.</li>';
      }).join('') + '</ul><p class="nota" style="margin:6px 0 0">Depois de aplicar, os pendentes aparecem na grade com botões para encaixar.</p></div>';
    }
    return h;
  }

  function desenharPreviaRodizio() {
    const alvo = $('#rod-previa');
    if (!alvo) return;
    const r1 = R.simularRodizio(rasc, rodForm);
    if (r1.erro) { alvo.innerHTML = '<p class="erro-form">' + esc(r1.erro) + '</p>'; rodPrevia = null; $('#rod-aplicar').disabled = true; return; }
    let html = blocoResultado(r1, rodForm.slot);
    let final = r1.estado;
    if (rodForm.modo === 'dividir' && rodForm.inverter) {
      const { dia, hora } = R.lerSlot(rodForm.slot);
      if (R.HORAS.includes(hora + 1)) {
        const s2 = R.slotId(dia, hora + 1);
        const r2 = R.simularRodizio(r1.estado, Object.assign({}, rodForm, { slot: s2, salaA: rodForm.salaB, salaB: rodForm.salaA }));
        if (!r2.erro) { html += '<hr style="border:0;border-top:1px solid var(--line);margin:14px 0">' + blocoResultado(r2, s2); final = r2.estado; }
      } else {
        html += '<p class="nota">Não há horário seguinte neste dia para a troca.</p>';
      }
    }
    const v = R.validar(final);
    html += v.ok ? '<p class="meta-ok">Resultado sem erros: pode ser salvo.</p>' : '<p class="erro-form">Depois de aplicar, o rascunho terá ' + plural(v.erros.length, 'erro', 'erros') + ' e o salvamento ficará bloqueado até corrigir.</p>';
    alvo.innerHTML = '<p class="nota">Prévia: nada muda até você clicar em “Aplicar ao rascunho”.</p>' + html;
    rodPrevia = final;
    $('#rod-aplicar').disabled = false;
  }

  /* ---------- sugerir encaixes ---------- */

  let propostaAtual = null;

  function abrirSugestao() {
    const r = R.sugerirEncaixes(rasc);
    propostaAtual = r.propostas;
    const nPac = rasc.alunos.filter((a) => a.modalidade === 'pacote').length;
    let h = cabModal('Sugerir encaixes', 'Preenche os horários livres do pacote (seg a qui, 14h às 17h) sem mexer em quem já está alocado. Respeita o curso contratado, a capacidade e os limites de rodízio. Alunos que já frequentam o Center são atendidos primeiro.');
    h += '<div class="alertas">' +
      '<div class="alerta ' + (r.propostas.length ? 'ok' : '') + '"><h3>' + plural(r.propostas.length, 'encaixe proposto', 'encaixes propostos') + '</h3>' + (r.propostas.length ? 'Confira abaixo antes de aplicar.' : 'Não há horário livre que possa ser preenchido.') + '</div>' +
      '<div class="alerta ' + (r.pendencias.length ? 'pend' : 'ok') + '"><h3>' + plural(r.pendencias.length, 'pendência', 'pendências') + '</h3>' + (r.pendencias.length ? 'Blocos que continuariam sem alocação.' : 'Os ' + nPac + ' alunos do pacote ficariam com os 12 blocos preenchidos.') + '</div></div>';
    if (r.faltas.length) {
      h += '<div class="alerta erro" style="margin-top:10px"><h3>Onde falta vaga</h3><ul>' + r.faltas.map((f) => '<li><strong>' + R.nomeSlot(f.slot) + '</strong>: faltam vagas para ' + plural(f.quantidade, 'aluno', 'alunos') + ' (' + f.alunoIds.map((id) => esc(NOMES[id])).join(', ') + ').' +
        (f.lotadas.length ? ' Lotadas: ' + esc(f.lotadas.join('; ')) + '.' : '') + (f.fechadas.length ? ' Indisponíveis: ' + esc(f.fechadas.join('; ')) + '.' : '') + '</li>').join('') + '</ul></div>';
    }
    if (r.propostas.length) {
      h += '<h3 style="margin-top:14px">Proposta</h3><div class="tab-simples-wrap"><table class="simples"><thead><tr><th>Horário</th><th>Aluno</th><th>Grupo</th><th>Sala</th><th>Atividade</th></tr></thead><tbody>' +
        r.propostas.map((p) => '<tr><td>' + R.nomeSlot(p.slot) + '</td><td>' + esc(nomeCompleto(mapa[p.alunoId])) + '</td><td>' + esc(rotuloGrupo(mapa[p.alunoId])) + '</td><td>' + esc(R.SALA[p.sala].nome) + '</td><td>' + esc(p.atividade) + '</td></tr>').join('') +
        '</tbody></table></div>';
    }
    if (r.pendencias.length) {
      h += '<h3 style="margin-top:14px">Pendências</h3><div class="tab-simples-wrap"><table class="simples"><thead><tr><th>Horário</th><th>Aluno</th><th>Motivo</th></tr></thead><tbody>' +
        r.pendencias.map((p) => '<tr><td>' + R.nomeSlot(p.slot) + '</td><td>' + esc(nomeCompleto(mapa[p.alunoId])) + '</td><td>' + esc(p.motivo) + '</td></tr>').join('') + '</tbody></table></div>';
    }
    h += '<div class="modal-rod"><button type="button" class="btn" data-acao="fechar-modal">Fechar</button>' +
      (r.propostas.length ? '<button type="button" class="btn primario" data-acao="aplicar-sugestao">Aplicar proposta ao rascunho</button>' : '') + '</div>';
    abrirModal(h);
  }

  /* ---------- cadastro de aluno ---------- */

  let excluirArmado = false;

  function abrirFormAluno(id) {
    const a = id ? mapa[id] : null;
    excluirArmado = false;
    const novo = !a;
    const d = a || { id: String(rasc.proximoId).padStart(3, '0'), nome: '', serie: '', modalidade: 'pacote', curso: 'apoio-port', contratos: [], robotica: false, grupo: rasc.config.grupos[0], subgrupo: 'A', situacao: 'novo', disponibilidade: R.SLOTS_PACOTE.slice() };
    const pac = d.modalidade === 'pacote';
    let h = cabModal(novo ? 'Novo aluno' : 'Editar aluno', 'Identificador interno: #' + esc(d.id) + (novo ? ' (gerado automaticamente)' : ''));
    h += '<form id="form-aluno" class="form" novalidate>' +
      '<div class="linha"><label class="campo"><span>Nome completo</span><input type="text" id="fa-nome" name="nome" required value="' + esc(d.nome) + '"></label>' +
      '<label class="campo"><span>Série ou faixa etária</span><input type="text" id="fa-serie" name="serie" value="' + esc(d.serie) + '" placeholder="Ex.: 3º ano ou 7 a 9 anos"></label></div>' +
      '<div class="linha"><fieldset><legend>Modalidade</legend><div class="opcoes">' +
      '<label><input type="radio" name="modalidade" id="fa-mod-pacote" value="pacote"' + (pac ? ' checked' : '') + '> Pacote</label>' +
      '<label><input type="radio" name="modalidade" id="fa-mod-avulso" value="avulso"' + (!pac ? ' checked' : '') + '> Avulso</label></div></fieldset>' +
      '<fieldset><legend>Situação</legend><div class="opcoes">' +
      '<label><input type="radio" name="situacao" id="fa-sit-atual" value="atual"' + (d.situacao !== 'novo' ? ' checked' : '') + '> Já frequenta o Center</label>' +
      '<label><input type="radio" name="situacao" id="fa-sit-novo" value="novo"' + (d.situacao === 'novo' ? ' checked' : '') + '> Aluno novo</label></div></fieldset></div>' +
      '<div class="linha" id="fa-bloco-pacote"' + (pac ? '' : ' hidden') + '>' +
      '<label class="campo"><span>Curso principal</span><select id="fa-curso" name="curso">' + R.CURSOS.map((c) => '<option value="' + c.id + '"' + (d.curso === c.id ? ' selected' : '') + '>' + esc(c.nome) + '</option>').join('') + '</select></label>' +
      '<label class="campo"><span>Grupo</span><select id="fa-grupo" name="grupo"><option value="">Sem grupo</option>' + rasc.config.grupos.map((g) => '<option' + (d.grupo === g ? ' selected' : '') + '>' + esc(g) + '</option>').join('') + '</select></label>' +
      '<label class="campo"><span>Subgrupo (até 5)</span><select id="fa-subgrupo" name="subgrupo"><option value="">—</option><option' + (d.subgrupo === 'A' ? ' selected' : '') + '>A</option><option' + (d.subgrupo === 'B' ? ' selected' : '') + '>B</option></select></label></div>' +
      '<fieldset id="fa-bloco-avulso"' + (pac ? ' hidden' : '') + '><legend>Atividades contratadas (avulso)</legend><div class="opcoes">' +
      R.CONTRATOS_AVULSO.map((c, i) => '<label><input type="checkbox" id="fa-ct-' + i + '" name="contratos" value="' + esc(c.chave) + '"' + ((d.contratos || []).includes(c.chave) ? ' checked' : '') + '> ' + esc(c.nome) + '</label>').join('') + '</div></fieldset>' +
      '<label><input type="checkbox" id="fa-robotica" name="robotica"' + (d.robotica ? ' checked' : '') + '> Robótica contratada (adicional)</label>' +
      '<fieldset><legend>Disponibilidade</legend><div class="tab-simples-wrap"><table class="disp-grade"><thead><tr><th></th>' + R.DIAS.map((dd) => '<th>' + dd.curto + '</th>').join('') + '</tr></thead><tbody>' +
      R.HORAS.map((hh) => '<tr><th>' + R.faixa(hh) + '</th>' + R.DIAS.map((dd) => {
        const s = R.slotId(dd.id, hh);
        return '<td><input type="checkbox" id="fa-disp-' + s + '" name="disp" value="' + s + '" aria-label="' + R.nomeSlot(s) + '"' + ((d.disponibilidade || []).includes(s) ? ' checked' : '') + '></td>';
      }).join('') + '</tr>').join('') + '</tbody></table></div></fieldset>' +
      '<p id="fa-erro" class="erro-form" hidden></p>' +
      '<div class="modal-rod">' + (novo ? '' : '<button type="button" class="btn perigo" id="fa-excluir" data-acao="excluir-aluno" data-aluno="' + esc(d.id) + '">Excluir aluno</button>') +
      '<button type="button" class="btn" data-acao="fechar-modal">Cancelar</button><button type="submit" class="btn primario">' + (novo ? 'Cadastrar' : 'Salvar no rascunho') + '</button></div></form>';
    abrirModal(h);
    const form = $('#form-aluno');
    form.addEventListener('change', (e) => {
      if (e.target.name !== 'modalidade') return;
      const p = form.modalidade.value === 'pacote';
      $('#fa-bloco-pacote').hidden = !p;
      $('#fa-bloco-avulso').hidden = p;
    });
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const nome = form.nome.value.trim().replace(/\s+/g, ' ');
      const erro = $('#fa-erro');
      if (!nome) { erro.textContent = 'Informe o nome do aluno.'; erro.hidden = false; form.nome.focus(); return; }
      const modalidade = form.modalidade.value;
      const contratos = Array.from(form.querySelectorAll('input[name="contratos"]:checked')).map((x) => x.value);
      const robotica = form.robotica.checked;
      if (modalidade === 'avulso' && !contratos.length && !robotica) { erro.textContent = 'Marque ao menos uma atividade contratada para o aluno avulso.'; erro.hidden = false; return; }
      const dados = {
        id: d.id, nome, serie: form.serie.value.trim(), modalidade,
        curso: modalidade === 'pacote' ? form.curso.value : '',
        contratos: modalidade === 'avulso' ? contratos : [],
        robotica,
        grupo: modalidade === 'pacote' ? form.grupo.value : '',
        subgrupo: modalidade === 'pacote' ? form.subgrupo.value : '',
        situacao: form.situacao.value,
        disponibilidade: Array.from(form.querySelectorAll('input[name="disp"]:checked')).map((x) => x.value),
        demo: a ? !!a.demo : false,
      };
      mudar((s) => {
        const i = s.alunos.findIndex((x) => x.id === d.id);
        if (i >= 0) s.alunos[i] = dados;
        else { s.alunos.push(dados); s.proximoId = Number(d.id) + 1; }
      });
      fecharModal();
      toast(novo ? nome + ' cadastrado(a) com o #' + d.id + '.' : 'Cadastro de ' + nome + ' atualizado no rascunho.');
    });
  }

  /* ---------- ações (cliques) ---------- */

  const acoes = {
    'dia': (el) => { ui.dia = el.dataset.dia; ui.destaque = []; ui.sel = []; render(); },
    'dia-salas': (el) => { ui.diaSalas = el.dataset.dia; render(); },
    'editar': () => { ui.editar = !ui.editar; ui.sel = []; render(); },
    'chip': (el) => {
      const { aluno, slot, sala } = el.dataset;
      if (ui.editar) alternarSel(aluno, slot, sala || null);
      else abrirRotina(aluno);
    },
    'sel-cel': (el) => {
      const { slot, sala } = el.dataset;
      R.alunosNaCelula(rasc, slot, sala).forEach((id) => {
        if (!ui.sel.some((s) => s.alunoId === id && s.slot === slot && s.sala === sala)) ui.sel.push({ alunoId: id, slot, sala });
      });
      render();
    },
    'mover-aqui': (el) => mover(ui.sel.slice(), el.dataset.slot, el.dataset.sala),
    'trocar': trocar,
    'remover-sel': () => {
      const n = ui.sel.filter((s) => s.sala).length;
      mudar((s) => ui.sel.forEach((it) => { if (it.sala) removerAlocacao(s, it.alunoId, it.slot, it.sala); }));
      ui.sel = []; render();
      toast(plural(n, 'aluno retirado', 'alunos retirados') + ' da sala. Quem é do pacote aparece em “Sem alocação”.');
    },
    'limpar-sel': () => { ui.sel = []; render(); },
    'add-aluno': (el) => abrirEscolhaAluno(el.dataset.slot, el.dataset.sala),
    'escolher-aluno': (el) => {
      const { aluno, slot, sala } = el.dataset;
      mudar((s) => adicionarAlocacao(s, aluno, slot, sala));
      fecharModal();
      toast(NOMES[aluno] + ' adicionado(a) em ' + R.SALA[sala].nome + ' · ' + R.nomeSlot(slot) + '.' + (val.ok ? '' : ' Há erros: o salvamento está bloqueado.'));
    },
    'encaixar': (el) => {
      const { aluno, slot, sala } = el.dataset;
      mudar((s) => adicionarAlocacao(s, aluno, slot, sala));
      toast(NOMES[aluno] + ' encaixado(a) em ' + R.SALA[sala].nome + ' · ' + R.nomeSlot(slot) + '.');
    },
    'ir': (el) => {
      const celulas = JSON.parse(el.dataset.celulas || '[]');
      if (!celulas.length) return;
      ui.dia = R.lerSlot(celulas[0][0]).dia;
      ui.destaque = celulas;
      if (ui.view !== 'grade') irPara('grade'); else render();
      const td = document.querySelector('td.cel.destaque');
      if (td) td.scrollIntoView({ block: 'center', inline: 'center', behavior: 'smooth' });
    },
    'rotina': (el) => abrirRotina(el.dataset.aluno),
    'rodizio': () => abrirRodizio(),
    'aplicar-rodizio': () => {
      if (!rodPrevia) return;
      const slot = rodForm.slot;
      rasc = normalizar(rodPrevia);
      rodPrevia = null;
      persistir();
      ui.dia = R.lerSlot(slot).dia;
      ui.destaque = R.SALAS.map((s) => [slot, s.id]).filter(([sl, sa]) => sa === rodForm.salaA || sa === rodForm.salaB);
      fecharModal();
      render();
      const n = R.pendenciasAtivas(rasc).filter((p) => p.slot === slot).length;
      toast('Rodízio aplicado ao rascunho.' + (n ? ' ' + plural(n, 'aluno ficou pendente', 'alunos ficaram pendentes') + ': veja as sugestões no topo.' : ''));
    },
    'sugerir': abrirSugestao,
    'aplicar-sugestao': () => {
      if (!propostaAtual || !propostaAtual.length) return;
      const n = propostaAtual.length;
      substituir(R.aplicarPropostas(rasc, propostaAtual));
      propostaAtual = null;
      fecharModal();
      toast(plural(n, 'encaixe aplicado', 'encaixes aplicados') + ' ao rascunho. Confira e salve.');
    },
    'imprimir-grade': () => imprimir(htmlImpressaoGrade()),
    'imprimir-rotina': (el) => {
      const a = mapa[el.dataset.aluno];
      imprimir('<h1>Rotina semanal — ' + esc(nomeCompleto(a)) + '</h1><p class="sub">#' + esc(a.id) + ' · ' + esc(a.serie) + ' · ' + esc(descricaoAluno(a)) + ' · Ensina Mais Center Petrolina · ' + new Date().toLocaleDateString('pt-BR') + (a.demo ? ' · DEMONSTRAÇÃO (dados fictícios)' : '') + '</p>' + tabelaRotina(a, true));
    },
    'csv-rotina': (el) => {
      const a = mapa[el.dataset.aluno];
      const linhas = [['Dia', 'Horário', 'Sala', 'Atividade']].concat(linhasRotina(a).map((l) => [l.dia, l.hora, l.sala, l.atividade + (l.conflito ? ' (conflito)' : '')]));
      const csv = '﻿' + linhas.map((l) => l.map((c) => '"' + String(c).replace(/"/g, '""') + '"').join(';')).join('\r\n');
      baixar('rotina-' + a.id + '-' + arquivoSeguro(a.nome) + '.csv', csv, 'text/csv;charset=utf-8');
    },
    'copiar-rotina': (el) => copiar(textoRotina(mapa[el.dataset.aluno]), 'Rotina copiada.'),
    'novo-aluno': () => abrirFormAluno(null),
    'editar-aluno': (el) => abrirFormAluno(el.dataset.aluno),
    'excluir-aluno': (el) => {
      const id = el.dataset.aluno;
      if (!excluirArmado) { excluirArmado = true; el.textContent = 'Confirmar exclusão'; return; }
      const nome = mapa[id] ? mapa[id].nome : '#' + id;
      mudar((s) => {
        s.alunos = s.alunos.filter((a) => a.id !== id);
        s.alocacoes = s.alocacoes.filter((a) => a.alunoId !== id);
        s.pendencias = s.pendencias.filter((p) => p.alunoId !== id);
      });
      fecharModal();
      toast(nome + ' foi excluído(a) do rascunho. Use “Descartar alterações” para desfazer.');
    },
    'novo-grupo': () => {
      mudar((s) => { let n = s.config.grupos.length + 1; while (s.config.grupos.includes('G' + n)) n++; s.config.grupos.push('G' + n); });
      toast('Grupo criado. Atribua alunos a ele no cadastro.');
    },
    'tirar-demo-dia': () => {
      mudar((s) => R.HORAS.forEach((h) => R.SALAS.forEach((sa) => { const o = s.ofertas[R.slotId(ui.diaSalas, h)]; if (o && o[sa.id]) o[sa.id].demo = false; })));
      toast('Selo de demonstração removido de ' + R.diaPorId(ui.diaSalas).nome + '.');
    },
    'salvar': salvar,
    'descartar': descartar,
    'restaurar-demo': () => {
      substituir(D.criarDemo());
      ui.sel = []; ui.destaque = []; ui.explica = null;
      render();
      toast('Demonstração carregada no rascunho. Salve para manter ou descarte para voltar.');
    },
    'exportar-json': () => {
      const conteudo = JSON.stringify(rasc, null, 2);
      if (EMBUTIDO) { copiar(conteudo, 'Backup copiado em texto (JSON).'); return; }
      baixar('escala-alunos-backup-' + new Date().toISOString().slice(0, 10) + '.json', conteudo, 'application/json');
    },
    'importar-json': () => {
      let inp = $('#arquivo-backup');
      if (!inp) {
        inp = document.createElement('input');
        inp.type = 'file'; inp.accept = '.json,application/json'; inp.id = 'arquivo-backup'; inp.hidden = true;
        document.body.appendChild(inp);
        inp.addEventListener('change', () => {
          const f = inp.files && inp.files[0];
          if (!f) return;
          const leitor = new FileReader();
          leitor.onload = () => {
            try {
              const o = JSON.parse(leitor.result);
              if (!estadoValido(o)) throw new Error('formato');
              substituir(o);
              toast('Backup importado para o rascunho. Confira e salve.');
            } catch (e) { toast('Arquivo inválido: escolha um backup exportado por este sistema.'); }
            inp.value = '';
          };
          leitor.readAsText(f);
        });
      }
      inp.click();
    },
    'fechar-modal': fecharModal,
    'fechar-explica': () => { ui.explica = null; ui.destaque = []; render(); },
    'demo1': () => {
      ui.dia = 'seg'; ui.editar = false; ui.sel = [];
      ui.destaque = [['seg-14', 'brinquedoteca'], ['seg-14', 'reforco'], ['seg-15', 'reforco'], ['seg-15', 'brinquedoteca'], ['seg-16', 'apoio']];
      ui.explica = { titulo: 'Situação 1 · Rodízio 5 + 5 válido (segunda-feira)', paragrafos: [
        '<strong>14h–15h:</strong> o subgrupo G1-A (5 alunos) está na Brinquedoteca e o G1-B (5) no Reforço, junto com 2 avulsos de Português: 7/10. O selo “Rodízio G1 ≤5” mostra o limite de 5 do grupo em cada sala.',
        '<strong>15h–16h:</strong> os subgrupos trocam. G1-A vai para o Reforço (Matemática, com 3 avulsos: 8/10) e G1-B para a Brinquedoteca.',
        '<strong>16h–17h:</strong> o G1 inteiro (10) se reúne no Apoio Escolar, porque a atividade cadastrada é Português, o curso dos 10, e há 10 vagas.',
        'Para testar o limite, ligue a edição e tente mover um 6º aluno do G1 para a Brinquedoteca às 14h: o erro aparece e o salvamento fica bloqueado.',
      ] };
      if (ui.view !== 'grade') irPara('grade'); else render();
    },
    'demo2': () => {
      ui.dia = 'ter'; ui.sel = [];
      mudar((s) => adicionarAlocacao(s, '001', 'ter-14', 'reforco'));
      ui.destaque = [['ter-14', 'oficinas'], ['ter-14', 'reforco']];
      ui.explica = { titulo: 'Situação 2 · Aluno em duas salas ao mesmo tempo (terça-feira, 14h)', paragrafos: [
        'Ana Clara Souza (#001) já estava nas Oficinas (Passaporte da Leitura) às 14h e foi colocada também no Reforço Escolar no mesmo horário.',
        'As duas células ficam vermelhas, o nome dela aparece contornado e o botão <strong>Salvar</strong> fica desativado. A barra do topo mostra “Salvamento bloqueado”.',
        'Para resolver: ligue a edição, selecione o nome dela no Reforço e use “Tirar da sala”, ou clique em “Descartar alterações”.',
      ] };
      if (ui.view !== 'grade') irPara('grade'); else render();
      toast('Conflito criado no rascunho para demonstração.');
    },
    'demo3': () => {
      ui.dia = 'qua'; ui.sel = [];
      ui.destaque = [['qua-14', 'reforco'], ['qua-14', 'brinquedoteca']];
      ui.explica = { titulo: 'Situação 3 · Reforço com 7 avulsos: só cabem mais 3 (quarta-feira, 14h)', paragrafos: [
        'O Reforço Escolar (Matemática) já tem 7 alunos avulsos às 14h. O grupo G2 está sem alocação nesse horário.',
        'No rodízio Brinquedoteca + Reforço, o G2-A (5) vai para a Brinquedoteca. Do G2-B, só 3 cabem no Reforço; os outros 2 ficam pendentes, com sugestão de outra sala no mesmo horário (Oficinas, que tem vagas) ou do Reforço em outro horário.',
        'Clique em “Aplicar ao rascunho” para ver os pendentes na grade, com botões para encaixar.',
      ] };
      if (ui.view !== 'grade') irPara('grade'); else render();
      abrirRodizio({ slot: 'qua-14', grupo: 'G2', modo: 'dividir', salaA: 'brinquedoteca', salaB: 'reforco', limite: 5, inverter: false });
    },
  };

  document.addEventListener('click', (e) => {
    const el = e.target.closest('[data-acao]');
    if (!el || el.disabled) return;
    const f = acoes[el.dataset.acao];
    if (f) { e.preventDefault(); f(el, e); }
  });

  /* ---------- alterações em campos ---------- */

  document.addEventListener('change', (e) => {
    const t = e.target;
    if (t.dataset.oferta) {
      const { slot, sala, oferta: campo } = t.dataset;
      mudar((s) => {
        s.ofertas[slot] = s.ofertas[slot] || {};
        const o = s.ofertas[slot][sala] = s.ofertas[slot][sala] || { status: 'fechada', atividade: '', capacidade: 10, responsavel: '', demo: false };
        if (campo === 'status') {
          o.status = t.value;
          if (o.status === 'aberta' && !o.atividade) o.atividade = R.SALA[sala].atividades[0];
          if (o.status !== 'aberta') o.atividade = '';
        } else if (campo === 'atividade') {
          o.atividade = t.value;
          if (!o.atividade) o.status = 'indefinida';
        } else if (campo === 'capacidade') {
          o.capacidade = Math.max(0, Math.min(40, Number(t.value) || 0));
        } else if (campo === 'responsavel') {
          o.responsavel = t.value.trim();
        } else if (campo === 'demo') {
          o.demo = t.checked;
        }
      });
      return;
    }
    if (t.dataset.meta) {
      mudar((s) => { s.config.metas[t.dataset.meta] = Math.max(0, Math.min(12, Number(t.value) || 0)); });
      return;
    }
    if (t.dataset.config === 'limiteSubgrupo') {
      mudar((s) => { s.config.limiteSubgrupo = Math.max(1, Math.min(10, Number(t.value) || R.LIMITE_SUBGRUPO_PADRAO)); });
      return;
    }
    if (t.dataset.ui === 'filtro') { ui.filtro = t.value; render(); }
  });
  document.addEventListener('input', (e) => {
    if (e.target.dataset.ui === 'busca') { ui.busca = e.target.value; render(); }
  });

  /* ---------- arrastar e soltar ---------- */

  let arrastando = null;
  document.addEventListener('dragstart', (e) => {
    const c = e.target.closest && e.target.closest('.chip[draggable="true"]');
    if (!c) return;
    const item = { alunoId: c.dataset.aluno, slot: c.dataset.slot, sala: c.dataset.sala || null };
    const naSel = ui.sel.some((s) => s.alunoId === item.alunoId && s.slot === item.slot && s.sala === item.sala);
    arrastando = naSel ? ui.sel.slice() : [item];
    try { e.dataTransfer.setData('text/plain', item.alunoId); e.dataTransfer.effectAllowed = 'move'; } catch (er) { /* ok */ }
  });
  document.addEventListener('dragover', (e) => {
    if (!arrastando) return;
    const td = e.target.closest && e.target.closest('td[data-alvo]');
    if (!td) return;
    e.preventDefault();
    document.querySelectorAll('.alvo-drop').forEach((x) => { if (x !== td) x.classList.remove('alvo-drop'); });
    td.classList.add('alvo-drop');
  });
  document.addEventListener('drop', (e) => {
    if (!arrastando) return;
    const td = e.target.closest && e.target.closest('td[data-alvo]');
    if (!td) return;
    e.preventDefault();
    const itens = arrastando;
    arrastando = null;
    mover(itens, td.dataset.slot, td.dataset.sala);
  });
  document.addEventListener('dragend', () => {
    arrastando = null;
    document.querySelectorAll('.alvo-drop').forEach((x) => x.classList.remove('alvo-drop'));
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !$('#modal').hidden) fecharModal();
  });

  window.addEventListener('hashchange', lerHash);
  lerHash();
})();
