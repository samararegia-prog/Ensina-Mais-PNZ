/*
 * Ensalamento — Ensina Mais Turma da Mônica · Center Petrolina
 * Interface: planner do dia, salas, semana, alunos (ensalamento), cursos e horários.
 * As regras ficam em regras.js.
 */
(function () {
  'use strict';
  const R = window.Regras;
  const D = window.DadosDemo;

  const CH_SALVO = 'ensalamento-ensina-mais-pnz:salvo:v2';
  const CH_RASC = 'ensalamento-ensina-mais-pnz:rascunho:v2';
  const CH_UI = 'ensalamento-ensina-mais-pnz:ui:v2';
  const VIEWS = ['planner', 'salas', 'semana', 'alunos', 'cursos'];

  let EMBUTIDO = false; // dentro de um iframe (visualização online): impressão e download bloqueados
  try { EMBUTIDO = window.self !== window.top; } catch (e) { EMBUTIDO = true; }

  const $ = (s, el) => (el || document).querySelector(s);
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const plural = (n, um, varios) => n + ' ' + (n === 1 ? um : varios);
  const opt = (v, t, sel, dis) => '<option value="' + esc(v) + '"' + (sel ? ' selected' : '') + (dis ? ' disabled' : '') + '>' + esc(t) + '</option>';

  function ler(k) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : null; } catch (e) { return null; } }
  function gravar(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* sem armazenamento */ } }

  const estadoValido = (o) => o && o.versao === 2 && Array.isArray(o.alunos) && Array.isArray(o.cursos) && Array.isArray(o.salas) && Array.isArray(o.alocacoes);
  const REV = 7; // rev 6: reforço 6º–9º único, seg–qui · rev 2: oficinas seg–qui 14h–18h · rev 3: Programação sexta 14h–18h · rev 4: Apoio com mais de uma turma · rev 5: sala de Alfabetização
  function normalizar(o) {
    if ((o.rev || 1) < REV) {
      if (o.alunos.every((a) => a.demo)) return Object.assign(D.criarDemo(), { rev: REV });
      ['leitura', 'socio', 'prog'].forEach((id) => {
        const c = o.cursos.find((x) => x.id === id);
        const novo = R.CURSOS_PADRAO.find((x) => x.id === id);
        if (c && c.status !== 'definido' && !(c.janelas || []).length) Object.assign(c, R.clonar(novo));
      });
      const apoio = o.salas.find((x) => x.id === 'apoio');
      if (apoio) { apoio.variasAtividades = true; apoio.descricao = R.SALAS_PADRAO.find((x) => x.id === 'apoio').descricao; }
      if (!o.salas.some((x) => x.id === 'alfab')) o.salas.splice(o.salas.findIndex((x) => x.id === 'apoio') + 1, 0, R.clonar(R.SALAS_PADRAO.find((x) => x.id === 'alfab')));
      const alf = o.cursos.find((x) => x.id === 'alfab');
      if (alf) alf.sala = 'alfab';
      // rev 7: Reforço 1º–5º e 6º–9º em salas separadas; 6º–9º volta a ter Português, Matemática e Ciências
      if (o.salas.some((x) => x.id === 'reforco')) {
        const velha = o.salas.find((x) => x.id === 'reforco');
        const novas = ['reforco15', 'reforco69'].map((id) => R.clonar(R.SALAS_PADRAO.find((x) => x.id === id)));
        (velha.zonas || []).forEach((z) => { if (z.id === 'mesas') novas[0].capacidade = z.capacidade; if (z.id === 'cadeiras') novas[1].capacidade = z.capacidade; });
        o.salas.splice(o.salas.indexOf(velha), 1, ...novas);
      }
      const subs = ['reforco-69-port', 'reforco-69-mat', 'reforco-69-cien'];
      const padrao = (id) => R.clonar(R.CURSOS_PADRAO.find((c) => c.id === id));
      const pos = Math.max(0, o.cursos.findIndex((c) => c.cat === 'reforco'));
      const subsAntigos = subs.map((id) => o.cursos.find((c) => c.id === id)).filter(Boolean);
      o.cursos = o.cursos.filter((c) => c.cat !== 'reforco');
      const novosRef = ['reforco-15'].concat(subs).map((id) => {
        const velho = subsAntigos.find((c) => c.id === id);
        return velho ? Object.assign(velho, { sala: 'reforco69', zona: undefined }) : padrao(id);
      });
      o.cursos.splice(pos, 0, ...novosRef);
      // reforço 6º–9º único (rev 6) → matéria conforme o dia/horário marcado
      const materia = (slot) => subs.find((id) => R.ofertado(padrao(id), slot)) || 'reforco-69-port';
      o.alocacoes.forEach((x) => { if (x.curso === 'reforco-69') x.curso = materia(x.slot); });
      o.alunos.forEach((a) => {
        const c69 = a.contratos.find((c) => c.item === 'reforco-69');
        if (!c69) return;
        const conta = {};
        o.alocacoes.filter((x) => x.alunoId === a.id && subs.includes(x.curso)).forEach((x) => { conta[x.curso] = (conta[x.curso] || 0) + 1; });
        const itens = Object.keys(conta).length ? Object.entries(conta).map(([item, horas]) => ({ item, horas })) : [{ item: 'reforco-69-port', horas: c69.horas }];
        a.contratos = a.contratos.filter((c) => c.item !== 'reforco-69').concat(itens);
      });
      o.rev = REV;
    }
    o.proximoId = o.proximoId || (Math.max(0, ...o.alunos.map((a) => Number(a.id) || 0)) + 1);
    o.alunos.forEach((a) => { a.presenca = a.presenca || {}; a.contratos = a.contratos || []; });
    return o;
  }

  let salvo = ler(CH_SALVO);
  if (!estadoValido(salvo)) salvo = D.criarDemo();
  salvo = normalizar(salvo);
  let rasc = ler(CH_RASC);
  rasc = estadoValido(rasc) ? normalizar(rasc) : R.clonar(salvo);

  const uiSalva = ler(CH_UI) || {};
  const ui = {
    view: 'planner',
    dia: R.DIAS.some((d) => d.id === uiSalva.dia) ? uiSalva.dia : 'seg',
    faixa: 'todas',
    busca: '',
  };

  let val = R.validar(rasc);
  let mapa = R.mapaAlunos(rasc);
  let HOMON = {};
  let ens = null; // ensalamento aberto no modal

  /* ---------- rascunho e salvar ---------- */

  const sujo = () => JSON.stringify(rasc) !== JSON.stringify(salvo);
  function persistir() { gravar(CH_RASC, rasc); }
  function mudar(fn) { fn(rasc); persistir(); render(); }
  function substituir(novo) { rasc = normalizar(novo); persistir(); render(); }
  function salvar() {
    const v = R.validar(rasc);
    if (!v.ok) { toast('Salvamento bloqueado: corrija ' + plural(v.erros.length, 'erro', 'erros') + '.'); return; }
    salvo = R.clonar(rasc); gravar(CH_SALVO, salvo); persistir(); render();
    toast('Ensalamento salvo neste navegador.');
  }
  function descartar() { rasc = R.clonar(salvo); persistir(); render(); toast('Alterações descartadas.'); }

  /* ---------- textos ---------- */

  function calcularHomonimos() { HOMON = {}; rasc.alunos.forEach((a) => { HOMON[a.nome] = (HOMON[a.nome] || 0) + 1; }); }
  const nomeAluno = (a) => a.nome + (HOMON[a.nome] > 1 ? ' #' + a.id : '');
  function nomeCurto(a) {
    const p = a.nome.trim().split(/\s+/);
    return (p.length > 1 ? p[0] + ' ' + p[p.length - 1][0] + '.' : p[0]) + (HOMON[a.nome] > 1 ? ' #' + a.id : '');
  }
  const nomePlano = (a) => (R.PLANO[a.plano] ? R.PLANO[a.plano].nome : 'Curso avulso (sem pacote)');
  const curso = (id) => R.cursoPorId(rasc, id);
  const cursoCurto = (id) => (curso(id) || { curto: id }).curto;
  const rotuloCurso = (c, id) => (c ? (c.cat === 'intervalo' ? 'Intervalo · lanche' : c.curto) : id);
  function diasTexto(a) {
    return R.DIAS.filter((d) => a.presenca && a.presenca[d.id]).map((d) => d.curto + ' ' + a.presenca[d.id].entrada + 'h–' + a.presenca[d.id].saida + 'h').join(' · ') || 'sem dias marcados';
  }
  function quandoTexto(slots) {
    const porDia = {};
    slots.forEach((s) => { const { dia, hora } = R.lerSlot(s); (porDia[dia] = porDia[dia] || []).push(hora); });
    return R.DIAS.filter((d) => porDia[d.id]).map((d) => d.curto + ' ' + R.intervalos(porDia[d.id])).join(' · ');
  }
  const localCurso = (c) => (c ? R.nomeLocal(rasc, c.sala, R.zonaDoCurso(rasc, c)) : '');

  function alunosDoDia(dia) {
    return rasc.alunos.filter((a) => (a.presenca && a.presenca[dia]) || rasc.alocacoes.some((x) => x.alunoId === a.id && R.lerSlot(x.slot).dia === dia))
      .sort((x, y) => ((x.presenca[dia] || {}).entrada || 99) - ((y.presenca[dia] || {}).entrada || 99) || x.nome.localeCompare(y.nome, 'pt-BR'));
  }

  /* ---------- tela: planner do dia ---------- */

  function filtraAluno(a) {
    if (ui.faixa !== 'todas' && R.faixaDaSerie(a.serie) !== ui.faixa) return false;
    const q = ui.busca.trim().toLocaleLowerCase('pt-BR');
    return !q || a.nome.toLocaleLowerCase('pt-BR').includes(q) || a.id.includes(q);
  }

  function barraDias() {
    return '<div class="dias" role="group" aria-label="Dia da semana">' + R.DIAS.map((d) => {
      const slots = R.HORAS.map((h) => R.slotId(d.id, h));
      const nErr = val.erros.filter((e) => slots.includes(e.slot)).length;
      const nAl = alunosDoDia(d.id).length;
      return '<button type="button" class="dia-btn" data-acao="dia" data-dia="' + d.id + '" aria-pressed="' + (d.id === ui.dia) + '">' +
        d.nome.replace('-feira', '') + ' <span class="mudo num">' + nAl + '</span>' + (nErr ? '<span class="bolinha erro" title="erros">' + nErr + '</span>' : '') + '</button>';
    }).join('') + '</div>';
  }

  function filtrosHTML() {
    return '<div class="filtros"><label class="campo"><span>Série</span><select id="f-faixa" data-ui="faixa">' +
      opt('todas', 'Todas', ui.faixa === 'todas') + Object.entries(R.FAIXAS).map(([k, t]) => opt(k, t, ui.faixa === k)).join('') +
      '</select></label><label class="campo"><span>Buscar aluno</span><input type="search" id="f-busca" data-ui="busca" value="' + esc(ui.busca) + '" placeholder="Nome ou #"></label></div>';
  }

  function celulaPlanner(a, slot) {
    const alocs = R.alocacaoEm(rasc, a.id, slot);
    const pres = R.presente(a, slot);
    if (!alocs.length && !pres) return '<td class="pl-fora"><span class="sr">não está no Center</span></td>';
    if (!alocs.length) {
      const aguarda = R.progresso(rasc, a).linhas.filter((l) => l.falta > 0 && l.aDefinir).map((l) => l.nome);
      return '<td class="pl-vazio"><button type="button" class="pl-cel" data-acao="ensalar" data-aluno="' + esc(a.id) + '" data-slot="' + slot + '">' +
        '<strong>Sem atividade</strong><small>' + (aguarda.length ? 'aguardando horário: ' + esc(aguarda.join(', ')) : 'escolher atividade') + '</small></button></td>';
    }
    const erroAqui = val.erros.some((e) => e.slot === slot && (e.alunoIds || []).includes(a.id));
    return '<td' + (erroAqui ? ' class="pl-erro"' : '') + '>' + alocs.map((al) => {
      const c = curso(al.curso);
      return '<button type="button" class="pl-cel cat-' + (c ? c.cat : 'x') + '" data-acao="ensalar" data-aluno="' + esc(a.id) + '" data-slot="' + slot + '" title="' + esc((c ? c.nome : al.curso) + ' · ' + localCurso(c)) + '">' +
        '<strong>' + esc(rotuloCurso(c, al.curso)) + '</strong><small>' + esc(localCurso(c)) + '</small></button>';
    }).join('') + '</td>';
  }

  function viewPlanner() {
    const dia = R.diaPorId(ui.dia);
    const alunos = alunosDoDia(ui.dia).filter(filtraAluno);
    let h = '<section class="controle">' + barraDias() + '<div class="acoes">' +
      '<button type="button" class="btn primario" data-acao="novo-aluno">Ensalar aluno</button>' +
      '<button type="button" class="btn" data-acao="imprimir-planner">Imprimir planner do dia</button></div></section>';
    h += demosHTML();
    h += alertasHTML();
    h += '<section class="cartao sem-pad"><div class="cabeca pad"><div><h2>Planner · ' + esc(dia.nome) + '</h2><p>' + plural(alunos.length, 'aluno', 'alunos') +
      ' neste dia. Cada linha mostra onde o aluno está em cada horário. Clique no nome para ver os cursos dele, ou em um horário para mudar a atividade.</p></div>' + filtrosHTML() + '</div>';
    h += legendaHTML();
    h += '<div class="tabela-wrap plana"><table class="planner"><thead><tr><th class="pl-nome">Aluno</th>' + R.HORAS.map((hh) => '<th>' + R.faixaHora(hh) + '</th>').join('') + '</tr></thead><tbody>';
    alunos.forEach((a) => {
      const p = a.presenca[ui.dia];
      h += '<tr><th scope="row" class="pl-nome"><button type="button" class="link-nome" data-acao="cartao" data-aluno="' + esc(a.id) + '">' + esc(nomeAluno(a)) + '</button>' +
        '<small>' + esc(a.serie) + ' · ' + (p ? p.entrada + 'h às ' + p.saida + 'h' : 'sem horário de permanência') + '</small></th>' +
        R.HORAS.map((hh) => celulaPlanner(a, R.slotId(ui.dia, hh))).join('') + '</tr>';
    });
    if (!alunos.length) h += '<tr><td colspan="5" class="mudo pad">Nenhum aluno neste dia' + (ui.busca || ui.faixa !== 'todas' ? ' com esse filtro' : '') + '.</td></tr>';
    h += '</tbody><tfoot><tr><th class="pl-nome">No Center</th>' + R.HORAS.map((hh) => {
      const slot = R.slotId(ui.dia, hh);
      const n = rasc.alunos.filter((a) => R.presente(a, slot)).length;
      const b = R.ocupantes(rasc, slot, 'brinquedoteca').length;
      return '<td><strong class="num">' + plural(n, 'aluno', 'alunos') + '</strong><small>Brinquedoteca ' + b + '/' + R.capacidade(rasc, 'brinquedoteca') + '</small></td>';
    }).join('') + '</tr></tfoot></table></div></section>';
    return h;
  }

  function legendaHTML() {
    const it = [['aprof', 'Aprofundamento'], ['alfab', 'Alfabetização'], ['tec', 'Robótica / Programação'], ['reforco', 'Reforço'], ['oficina', 'Oficinas'], ['intervalo', 'Intervalo (Brinquedoteca)']];
    return '<div class="legenda pad">' + it.map(([c, t]) => '<span><i class="cat-' + c + '"></i>' + t + '</span>').join('') +
      '<span><i class="leg-vazio"></i>Sem atividade</span><span><i class="leg-erro"></i>Choque ou erro</span></div>';
  }

  /* ---------- tela: salas do dia ---------- */

  function colunasSalas() {
    const cols = [];
    rasc.salas.forEach((s) => {
      if (s.zonas) s.zonas.forEach((z) => cols.push({ sala: s.id, zona: z.id, titulo: s.nome, sub: z.nome }));
      else cols.push({ sala: s.id, zona: '', titulo: s.nome, sub: s.descricao || '' });
    });
    return cols;
  }
  const cursosDaColuna = (col) => rasc.cursos.filter((c) => c.sala === col.sala && (!col.zona || R.zonaDoCurso(rasc, c) === col.zona));

  function celulaSala(slot, col) {
    const st = R.situacaoSala(rasc, val, slot, col.sala, col.zona);
    const ids = R.ocupantes(rasc, slot, col.sala, col.zona);
    const cap = R.capacidade(rasc, col.sala, col.zona);
    const cursos = cursosDaColuna(col);
    const emUso = R.cursosNaSala(rasc, slot, col.sala).map(curso).filter((c) => c && (!col.zona || R.zonaDoCurso(rasc, c) === col.zona));
    const ofertados = emUso.length ? emUso : cursos.filter((c) => R.ofertado(c, slot));
    let h = '<td class="cel st-' + st + '">';
    h += '<div class="cel-topo"><span class="atv">' + (ofertados.length ? esc(ofertados.map((c) => rotuloCurso(c)).join(' · ')) : st === 'a-definir' ? 'Horário a definir' : 'Sem turma') + '</span>' +
      (ofertados.length || ids.length ? '<span class="cont">' + ids.length + '/' + cap + '</span>' : '') + '</div>';
    if (st === 'a-definir') h += '<div class="cel-meta">' + esc(cursos.filter((c) => c.status !== 'definido').map((c) => c.curto).join(', ')) + ' sem horário na grade</div>';
    if (ids.length) {
      h += '<div class="chips">' + ids.map((id) => {
        const a = mapa[id];
        const c = curso((R.alocacaoEm(rasc, id, slot).find((x) => (curso(x.curso) || {}).sala === col.sala) || {}).curso);
        return '<button type="button" class="chip cat-' + (c ? c.cat : 'x') + '" data-acao="cartao" data-aluno="' + esc(id) + '" title="' + esc((a ? a.nome + ' · ' + a.serie : id) + (c ? ' · ' + c.nome : '')) + '">' + esc(a ? nomeCurto(a) : id) + '</button>';
      }).join('') + '</div>';
    }
    const errs = val.porCelula[slot + '|' + col.sala + '|' + (col.zona || '')] || [];
    if (errs.length) h += '<div class="cel-msg">' + errs.slice(0, 2).map((e) => esc(e.msg)).join('<br>') + '</div>';
    return h + '</td>';
  }

  function viewSalas() {
    const cols = colunasSalas();
    let h = '<section class="controle">' + barraDias() + '<div class="acoes"><button type="button" class="btn" data-acao="imprimir-salas">Imprimir salas do dia</button></div></section>';
    h += alertasHTML();
    h += '<div class="legenda"><span><i class="st-vaga"></i>Com vaga</span><span><i class="st-lotada"></i>Lotada</span><span><i class="st-erro"></i>Choque ou acima da capacidade</span><span><i class="st-a-definir"></i>Horário a definir</span><span><i class="st-sem-oferta"></i>Sem turma</span></div>';
    h += '<div class="tabela-wrap"><table class="grade"><caption class="sr">' + esc(R.diaPorId(ui.dia).nome) + ': ocupação de cada sala por horário.</caption><thead><tr><th class="hora">Horário</th>' +
      cols.map((c) => '<th>' + esc(c.titulo) + '<small>' + esc(c.sub) + '</small></th>').join('') + '</tr></thead><tbody>';
    R.HORAS.forEach((hh) => {
      const slot = R.slotId(ui.dia, hh);
      h += '<tr><th class="hora" scope="row">' + R.faixaHora(hh) + '</th>' + cols.map((c) => celulaSala(slot, c)).join('') + '</tr>';
    });
    return h + '</tbody></table></div>';
  }

  /* ---------- tela: semana ---------- */

  function viewSemana() {
    let h = '<section class="cartao"><h2>Visão da semana</h2><p class="mudo">Turmas em cada horário e quantos alunos estão em cada uma. Clique em um dia para ver as salas com os nomes.</p></section>';
    h += '<div class="tabela-wrap"><table class="grade semana"><thead><tr><th class="hora">Horário</th>' +
      R.DIAS.map((d) => '<th><button type="button" class="link" data-acao="ir-salas" data-dia="' + d.id + '">' + d.nome.replace('-feira', '') + '</button></th>').join('') + '</tr></thead><tbody>';
    R.HORAS.forEach((hh) => {
      h += '<tr><th class="hora" scope="row">' + R.faixaHora(hh) + '</th>';
      R.DIAS.forEach((d) => {
        const slot = R.slotId(d.id, hh);
        const linhas = [];
        colunasSalas().forEach((col) => {
          if (col.sala === 'brinquedoteca') return;
          const cs = cursosDaColuna(col).filter((c) => R.ofertado(c, slot));
          if (!cs.length) return;
          const st = R.situacaoSala(rasc, val, slot, col.sala, col.zona);
          const ids = R.ocupantes(rasc, slot, col.sala, col.zona);
          cs.forEach((c) => {
            const n = ids.filter((id) => R.alocacaoEm(rasc, id, slot).some((x) => x.curso === c.id)).length;
            linhas.push('<li class="cat-' + c.cat + (st === 'lotada' ? ' lot' : '') + (st === 'erro' ? ' err' : '') + '"><span>' + esc(c.curto) + '</span><span class="num">' + n + '/' + R.capacidade(rasc, col.sala, col.zona) + '</span></li>');
          });
        });
        const pres = rasc.alunos.filter((a) => R.presente(a, slot)).length;
        const br = R.ocupantes(rasc, slot, 'brinquedoteca').length;
        h += '<td class="sem-cel"><ul>' + (linhas.join('') || '<li class="mudo">Sem turmas</li>') + '</ul><div class="sem-rod">' + plural(pres, 'aluno', 'alunos') + ' no Center' + (br ? ' · ' + br + ' no intervalo' : '') + '</div></td>';
      });
      h += '</tr>';
    });
    h += '</tbody></table></div>';
    const aDef = rasc.cursos.filter((c) => c.status !== 'definido');
    if (aDef.length) h += '<p class="caixa-nota">Ainda sem horário na grade: ' + aDef.map((c) => esc(c.nome) + (c.obs ? ' (' + esc(c.obs) + ')' : '')).join('; ') + '. Defina em <a href="#cursos">Cursos e horários</a>.</p>';
    return h;
  }

  /* ---------- tela: alunos ---------- */

  function situacaoAluno(a) {
    const pe = R.pendenciasAluno(rasc, a);
    const errs = val.erros.filter((e) => (e.alunoIds || []).includes(a.id));
    if (errs.length) return '<span class="pilula erro">' + plural(errs.length, 'erro', 'erros') + '</span>';
    const partes = [];
    pe.faltas.forEach((l) => partes.push(esc(l.nome.replace(/ \(.*\)/, '')) + ': faltam ' + l.falta + 'h' + (l.aDefinir ? ' (horário a definir)' : '')));
    if (pe.semAtividade.length) partes.push(plural(pe.semAtividade.length, 'hora sem atividade', 'horas sem atividade'));
    if (!partes.length) return '<span class="pilula ok">Completo</span>';
    return '<span class="pilula pend">Pendente</span> <small>' + partes.join(' · ') + '</small>';
  }

  function viewAlunos() {
    const lista = rasc.alunos.filter(filtraAluno).sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR') || a.id.localeCompare(b.id));
    const comPend = rasc.alunos.filter((a) => R.pendenciasAluno(rasc, a).total > 0).length;
    let h = '<section class="cartao"><div class="cabeca"><div><h2>Alunos</h2><p>' + plural(rasc.alunos.length, 'aluno', 'alunos') + ' · ' + plural(comPend, 'com pendência', 'com pendências') +
      '. Para ensalar: informe o nome, marque os cursos e os dias e horários em que o aluno fica. O sistema só libera horários sem choque e com vaga. O número (#) diferencia alunos com o mesmo nome.</p></div>' +
      '<button type="button" class="btn primario" data-acao="novo-aluno">Ensalar novo aluno</button></div>' + filtrosHTML() + '</section>';
    h += '<section class="cartao sem-pad"><div class="tab-simples-wrap"><table class="simples"><thead><tr><th>#</th><th>Aluno</th><th>Série</th><th>Plano</th><th>Cursos (no horário / contratado)</th><th>Dias no Center</th><th>Situação</th><th></th></tr></thead><tbody>';
    lista.forEach((a) => {
      const p = R.progresso(rasc, a);
      h += '<tr><td class="num">' + esc(a.id) + '</td><td><button type="button" class="link" data-acao="cartao" data-aluno="' + esc(a.id) + '">' + esc(a.nome) + '</button>' + (HOMON[a.nome] > 1 ? ' <span class="tag">mesmo nome</span>' : '') + (a.demo ? ' <span class="tag demo">fictício</span>' : '') + '</td>' +
        '<td>' + esc(a.serie) + '</td><td>' + esc(nomePlano(a)) + '</td>' +
        '<td><div class="chips">' + p.linhas.map((l) => '<span class="chip cat-' + ((curso(l.cursos[0]) || {}).cat || 'x') + '">' + esc(l.cursos.length > 1 ? 'Oficinas' : cursoCurto(l.cursos[0])) + ' <small>' + l.tem + '/' + l.horas + 'h</small></span>').join('') + '</div></td>' +
        '<td><small>' + esc(diasTexto(a)) + '</small></td><td>' + situacaoAluno(a) + '</td>' +
        '<td><button type="button" class="btn peq" data-acao="ensalar" data-aluno="' + esc(a.id) + '">Ensalar</button></td></tr>';
    });
    if (!lista.length) h += '<tr><td colspan="8" class="mudo">Nenhum aluno encontrado.</td></tr>';
    return h + '</tbody></table></div></section>';
  }

  /* ---------- tela: cursos e horários ---------- */

  function viewCursos() {
    let h = '<section class="cartao"><h2>Salas e lugares</h2><p class="mudo">Quantos alunos cabem em cada sala por horário. O Reforço 1º ao 5º (mesas redondas) e o Reforço 6º ao 9º (cadeiras) são salas separadas. No 6º ao 9º, Português, Matemática e Ciências podem acontecer juntas, dividindo os lugares.</p>' +
      '<div class="tab-simples-wrap"><table class="simples"><thead><tr><th>Sala</th><th>Uso</th><th>Lugares por horário</th></tr></thead><tbody>';
    rasc.salas.forEach((s) => {
      h += '<tr><td><strong>' + esc(s.nome) + '</strong></td><td>' + esc(s.descricao || '') + '</td><td>' +
        (s.zonas ? s.zonas.map((z) => '<label class="inline">' + esc(z.nome) + ' <input type="number" min="0" max="40" id="cap-' + s.id + '-' + z.id + '" data-cap="' + s.id + '" data-zona="' + z.id + '" value="' + z.capacidade + '"></label>').join(' ')
          : '<input type="number" min="0" max="40" id="cap-' + s.id + '" data-cap="' + s.id + '" value="' + s.capacidade + '" aria-label="Lugares em ' + esc(s.nome) + '">') + '</td></tr>';
    });
    h += '</tbody></table></div></section>';

    h += '<section class="cartao"><h2>Cursos e horários ofertados</h2><p class="mudo">Base: Grade de Horários 2027. Marque em quais horários cada curso acontece; o número na célula é quantos alunos já estão nela. Cursos “a definir” aparecem como pendência e só podem entrar no horário do aluno depois de ganhar horário.</p><div class="cursos-lista">';
    rasc.cursos.forEach((c) => {
      h += '<div class="curso-ed cat-borda-' + c.cat + '"><div class="curso-cab"><div><h3>' + esc(c.nome) + '</h3><p class="mudo">' + esc(localCurso(c)) + ' · ' + esc(R.SERIES[c.series[0]]) + ' a ' + esc(R.SERIES[c.series[1]]) + (c.carga ? ' · ' + c.carga + 'h por semana' : '') + (c.obs ? ' · ' + esc(c.obs) : '') + '</p></div>' +
        '<label class="campo"><span>Situação</span><select id="cs-' + c.id + '" data-curso-status="' + c.id + '">' + opt('definido', 'Horário definido', c.status === 'definido') + opt('a-definir', 'Horário a definir', c.status !== 'definido') + '</select></label></div>' +
        '<div class="tab-simples-wrap"><table class="disp-grade"><thead><tr><th></th>' + R.DIAS.map((d) => '<th>' + d.curto + '</th>').join('') + '</tr></thead><tbody>' +
        R.HORAS.map((hh) => '<tr><th>' + R.faixaHora(hh) + '</th>' + R.DIAS.map((d) => {
          const slot = R.slotId(d.id, hh);
          const marcado = (c.janelas || []).some((j) => j.dia === d.id && hh >= j.inicio && hh < j.fim);
          const n = rasc.alocacoes.filter((a) => a.curso === c.id && a.slot === slot).length;
          return '<td><label class="chk"><input type="checkbox" id="of-' + c.id + '-' + slot + '" data-oferta-curso="' + c.id + '" data-slot="' + slot + '"' + (marcado ? ' checked' : '') + (c.status !== 'definido' ? ' disabled' : '') + ' aria-label="' + esc(c.curto + ' ' + R.nomeSlot(slot)) + '">' + (n ? '<small class="num">' + n + '</small>' : '') + '</label></td>';
        }).join('') + '</tr>').join('') + '</tbody></table></div></div>';
    });
    h += '</div></section>';

    h += '<section class="cartao"><h2>Pacotes 2027</h2><p class="mudo">Horas por semana de cada pacote. O aprofundamento pode ser de Português ou de Matemática, escolhido no ensalamento de cada aluno. A montagem automática encaixa primeiro o aprofundamento e o reforço; as oficinas completam as horas livres.</p><div class="tab-simples-wrap"><table class="simples"><thead><tr><th>Pacote</th><th>Tardes</th><th>O que inclui (h/semana)</th><th class="num">Total</th></tr></thead><tbody>' +
      R.PLANOS.filter((p) => p.id !== 'avulso').map((p) => '<tr><td>' + esc(p.nome) + '</td><td class="num">' + p.turnos + '</td><td>' + p.itens.map(([i, hh]) => esc(i === 'APROF' ? 'Aprofundamento em Português ou Matemática' : R.nomeItem(rasc, i)) + ' ' + hh + 'h').join(' · ') + '</td><td class="num">' + p.itens.reduce((n, x) => n + x[1], 0) + 'h</td></tr>').join('') +
      '</tbody></table></div></section>';
    return h;
  }

  /* ---------- alertas ---------- */

  function alertasHTML() {
    const blocos = [];
    if (val.erros.length) {
      blocos.push('<div class="alerta erro"><h3>' + plural(val.erros.length, 'erro bloqueia', 'erros bloqueiam') + ' o salvamento</h3><ul>' +
        val.erros.map((e) => '<li>' + esc(e.msg) + (e.alunoIds && e.alunoIds[0] ? ' <button type="button" class="link" data-acao="ensalar" data-aluno="' + esc(e.alunoIds[0]) + '" data-slot="' + (e.slot || '') + '">corrigir</button>' : '') + '</li>').join('') + '</ul></div>');
    }
    const slots = R.HORAS.map((h) => R.slotId(ui.dia, h));
    const semAt = [];
    rasc.alunos.forEach((a) => {
      const s = R.pendenciasAluno(rasc, a).semAtividade.filter((x) => slots.includes(x));
      if (s.length) semAt.push('<li><button type="button" class="link" data-acao="ensalar" data-aluno="' + esc(a.id) + '" data-slot="' + s[0] + '">' + esc(nomeAluno(a)) + '</button>: ' + esc(s.map((x) => R.faixaHora(R.lerSlot(x).hora)).join(', ')) + '</li>');
    });
    if (semAt.length) blocos.push('<div class="alerta pend"><h3>' + plural(semAt.length, 'aluno com hora sem atividade', 'alunos com horas sem atividade') + ' · ' + esc(R.diaPorId(ui.dia).nome) + '</h3><ul>' + semAt.join('') + '</ul></div>');
    const aDef = rasc.cursos.filter((c) => c.status !== 'definido');
    if (aDef.length) {
      const afetados = rasc.alunos.filter((a) => R.progresso(rasc, a).linhas.some((l) => l.falta > 0 && l.aDefinir)).length;
      blocos.push('<div class="alerta aviso"><h3>Cursos sem horário na grade</h3>' + esc(aDef.map((c) => c.nome).join(', ')) + '. ' + plural(afetados, 'aluno aguarda', 'alunos aguardam') + ' esses horários. <a href="#cursos">Definir horários</a></div>');
    }
    if (!val.erros.length && !semAt.length) blocos.unshift('<div class="alerta ok"><h3>' + esc(R.diaPorId(ui.dia).nome) + ' sem choques</h3>Salas dentro da capacidade e todos os alunos com atividade em cada horário.</div>');
    return '<section class="alertas">' + blocos.join('') + '</section>';
  }

  /* ---------- demonstrações ---------- */

  function demosHTML() {
    return '<section class="demos" aria-label="Situações de teste"><strong>Situações de teste:</strong>' +
      '<button type="button" class="btn peq" data-acao="demo1">1 · Ensalar aluno novo</button>' +
      '<button type="button" class="btn peq" data-acao="demo2">2 · Choque de horário</button>' +
      '<button type="button" class="btn peq" data-acao="demo3">3 · Sala lotada</button>' +
      '<span>Alunos fictícios. Salas, cursos e horários da Grade 2027.</span></section>';
  }

  /* ---------- barra de salvar ---------- */

  function renderBarra() {
    const b = $('#barra-salvar');
    const s = sujo();
    b.className = 'barra-salvar' + (s ? ' sujo' : '') + (!val.ok ? ' bloqueado' : '');
    b.innerHTML = '<span class="estado">' + (!val.ok ? 'Salvamento bloqueado: ' + plural(val.erros.length, 'erro', 'erros') : s ? 'Alterações não salvas' : 'Tudo salvo') + '</span>' +
      '<span class="mudo">Protótipo: os dados ficam só neste navegador.</span><div class="acoes-salvar">' +
      '<button type="button" class="btn peq" data-acao="exportar-json">Exportar backup</button>' +
      '<button type="button" class="btn peq" data-acao="importar-json">Importar backup</button>' +
      '<button type="button" class="btn peq" data-acao="restaurar-demo">Restaurar demonstração</button>' +
      (s ? '<button type="button" class="btn peq" data-acao="descartar">Descartar alterações</button>' : '') +
      '<button type="button" class="btn peq primario" data-acao="salvar"' + (!s || !val.ok ? ' disabled' : '') + '>Salvar</button></div>';
  }

  /* ---------- render ---------- */

  function render() {
    val = R.validar(rasc);
    mapa = R.mapaAlunos(rasc);
    calcularHomonimos();
    renderBarra();
    document.querySelectorAll('.abas a').forEach((a) => { if (a.dataset.view === ui.view) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
    const app = $('#app');
    const foco = document.activeElement && app.contains(document.activeElement) ? document.activeElement.id : null;
    const views = { planner: viewPlanner, salas: viewSalas, semana: viewSemana, alunos: viewAlunos, cursos: viewCursos };
    app.innerHTML = (views[ui.view] || viewPlanner)();
    if (foco) {
      const el = document.getElementById(foco);
      if (el) { el.focus(); if (el.type === 'search') { const l = el.value.length; el.setSelectionRange(l, l); } }
    }
    gravar(CH_UI, { dia: ui.dia });
  }

  function irPara(view) { if (location.hash !== '#' + view) location.hash = view; else { ui.view = view; render(); } }
  function lerHash() { const v = location.hash.replace('#', ''); ui.view = VIEWS.includes(v) ? v : 'planner'; render(); }

  /* ---------- toast e modal ---------- */

  let toastTimer = null;
  function toast(msg) {
    const t = $('#toast'); t.textContent = msg; t.hidden = false;
    clearTimeout(toastTimer); toastTimer = setTimeout(() => { t.hidden = true; }, 4500);
  }
  function abrirModal(html) {
    $('#modal-corpo').innerHTML = html;
    $('#modal').hidden = false;
    const caixa = $('.modal-caixa'); if (caixa) caixa.scrollTop = 0;
  }
  function fecharModal() { $('#modal').hidden = true; $('#modal-corpo').innerHTML = ''; ens = null; }
  const cabModal = (titulo, sub) => '<div class="modal-cab"><div><h2 id="modal-titulo">' + titulo + '</h2>' + (sub ? '<p>' + sub + '</p>' : '') + '</div><button type="button" class="btn peq" data-acao="fechar-modal">Fechar</button></div>';

  /* ---------- cartão do aluno (clicar no nome) ---------- */

  function gradeAlunoHTML(estado, a) {
    let h = '<table class="simples rotina"><thead><tr><th>Horário</th>' + R.DIAS.map((d) => '<th>' + d.nome.replace('-feira', '') + '</th>').join('') + '</tr></thead><tbody>';
    R.HORAS.forEach((hh) => {
      h += '<tr><th scope="row">' + R.faixaHora(hh) + '</th>';
      R.DIAS.forEach((d) => {
        const slot = R.slotId(d.id, hh);
        const al = R.alocacaoEm(estado, a.id, slot);
        if (al.length) {
          h += '<td' + (al.length > 1 ? ' class="r-erro"' : '') + '>' + al.map((x) => { const c = R.cursoPorId(estado, x.curso); return '<span class="r-cur cat-' + (c ? c.cat : 'x') + '"><strong>' + esc(rotuloCurso(c, x.curso)) + '</strong><small>' + esc(c ? R.nomeLocal(estado, c.sala, R.zonaDoCurso(estado, c)) : '') + '</small></span>'; }).join('') + '</td>';
        } else h += R.presente(a, slot) ? '<td class="r-vazio">Sem atividade</td>' : '<td class="r-fora">—</td>';
      });
      h += '</tr>';
    });
    return h + '</tbody></table>';
  }

  function resumoCursosHTML(a) {
    const p = R.progresso(rasc, a);
    let h = '<table class="simples"><thead><tr><th>Curso</th><th>Sala</th><th>Quando</th><th class="num">Horas</th><th>Situação</th></tr></thead><tbody>';
    p.linhas.forEach((l) => {
      const cs = [...new Set(l.slots.map((x) => x.curso))].map(curso).filter(Boolean);
      const st = l.falta ? '<span class="meta-falta">faltam ' + l.falta + 'h' + (l.aDefinir ? ' · horário a definir' : '') + '</span>' : '<span class="meta-ok">completo</span>';
      h += '<tr><td><strong>' + esc(l.nome) + '</strong></td><td>' + esc(cs.map(localCurso).join(', ') || '—') + '</td><td>' + esc(quandoTexto(l.slots.map((x) => x.slot)) || '—') + '</td><td class="num">' + l.tem + '/' + l.horas + 'h</td><td>' + st + '</td></tr>';
    });
    p.extras.forEach((x) => { h += '<tr><td>' + esc(cursoCurto(x.curso)) + ' <span class="tag">não contratado</span></td><td>' + esc(localCurso(curso(x.curso))) + '</td><td>' + esc(R.nomeSlot(x.slot)) + '</td><td class="num">1h</td><td></td></tr>'; });
    if (p.intervalos.length) h += '<tr><td><strong>Intervalo · lanche e descanso</strong></td><td>Brinquedoteca</td><td>' + esc(quandoTexto(p.intervalos)) + '</td><td class="num">' + p.intervalos.length + 'h</td><td></td></tr>';
    if (!p.linhas.length && !p.extras.length) h += '<tr><td colspan="5" class="mudo">Nenhum curso cadastrado.</td></tr>';
    return h + '</tbody></table>';
  }

  function abrirCartao(id) {
    const a = mapa[id];
    if (!a) return;
    const pe = R.pendenciasAluno(rasc, a);
    let h = cabModal(esc(nomeAluno(a)), '#' + esc(a.id) + ' · ' + esc(a.serie) + ' · ' + esc(nomePlano(a)) + ' · ' + (a.situacao === 'novo' ? 'aluno novo' : 'já frequenta o Center'));
    h += '<h3>Cursos com a gente</h3><div class="tab-simples-wrap">' + resumoCursosHTML(a) + '</div>';
    h += '<p><strong>Dias no Center:</strong> ' + esc(diasTexto(a)) + '</p>';
    if (pe.semAtividade.length) h += '<p class="meta-falta">Sem atividade em: ' + esc(pe.semAtividade.map(R.nomeSlot).join(', ')) + '.</p>';
    h += '<h3>Semana</h3><div class="tab-simples-wrap">' + gradeAlunoHTML(rasc, a) + '</div>';
    h += '<div class="modal-rod">' + (EMBUTIDO ? '<span class="caixa-nota">Nesta visualização o navegador bloqueia impressão e download. Abra o index.html do projeto no navegador para imprimir.</span>' : '') +
      '<button type="button" class="btn" data-acao="copiar-aluno" data-aluno="' + esc(a.id) + '">Copiar resumo</button>' +
      (EMBUTIDO ? '' : '<button type="button" class="btn" data-acao="csv-aluno" data-aluno="' + esc(a.id) + '">Baixar planilha (CSV)</button><button type="button" class="btn" data-acao="imprimir-aluno" data-aluno="' + esc(a.id) + '">Imprimir</button>') +
      '<button type="button" class="btn primario" data-acao="ensalar" data-aluno="' + esc(a.id) + '">Editar ensalamento</button></div>';
    abrirModal(h);
  }

  function textoAluno(a) {
    const p = R.progresso(rasc, a);
    let t = nomeAluno(a) + ' (#' + a.id + ') · ' + a.serie + ' · ' + nomePlano(a) + '\nEnsina Mais Turma da Mônica · Center Petrolina\n\nCursos:\n';
    p.linhas.forEach((l) => { t += '- ' + l.nome + ': ' + l.tem + '/' + l.horas + 'h' + (l.slots.length ? ' · ' + quandoTexto(l.slots.map((x) => x.slot)) : '') + (l.falta ? ' (faltam ' + l.falta + 'h)' : '') + '\n'; });
    if (p.intervalos.length) t += '- Intervalo (Brinquedoteca): ' + quandoTexto(p.intervalos) + '\n';
    t += '\nDias no Center: ' + diasTexto(a) + '\n';
    return t;
  }

  /* ---------- ensalamento (cadastro + horário do aluno) ---------- */

  function novoId() {
    let n = rasc.proximoId || 1;
    while (rasc.alunos.some((a) => a.id === String(n).padStart(3, '0'))) n++;
    return String(n).padStart(3, '0');
  }
  function presencaVazia() { const p = {}; R.DIAS.forEach((d) => { p[d.id] = null; }); return p; }

  function abrirEnsalamento(alunoId, extra) {
    const existente = alunoId && mapa[alunoId];
    const aluno = existente ? R.clonar(existente)
      : { id: novoId(), nome: '', serie: '2º ano', plano: 'anual-13-2', contratos: R.contratosDoPlano('anual-13-2', 'aprof-port'), presenca: presencaVazia(), situacao: 'novo', obs: '', demo: false };
    ens = {
      novo: !existente, aluno,
      alocs: existente ? R.alocacoesDoAluno(rasc, alunoId).map((a) => ({ slot: a.slot, curso: a.curso })) : [],
      sel: null, novas: [], pendentes: null, nota: null, aviso: null, confirmarExclusao: false,
      aprof: 'aprof-port',
    };
    Object.assign(ens, extra || {});
    ens.aluno.presenca = Object.assign(presencaVazia(), ens.aluno.presenca);
    if (ens.aluno.contratos.some((c) => c.item === 'aprof-mat')) ens.aprof = 'aprof-mat';
    abrirModal('<div id="ens"></div>');
    if (ens.montarAoAbrir) montarEns(true);
    desenharEns();
  }

  function estadoEns() {
    const s = R.clonar(rasc);
    s.alunos = s.alunos.filter((a) => a.id !== ens.aluno.id).concat([R.clonar(ens.aluno)]);
    s.alocacoes = s.alocacoes.filter((a) => a.alunoId !== ens.aluno.id).concat(ens.alocs.map((a) => ({ alunoId: ens.aluno.id, slot: a.slot, curso: a.curso })));
    return s;
  }

  /** Motivo de bloqueio para colocar o curso no horário (desconsidera o que o aluno já tem nesse horário, pois será trocado). */
  function motivoEns(s, cursoId, slot) {
    const s2 = R.clonar(s);
    s2.alocacoes = s2.alocacoes.filter((a) => !(a.alunoId === ens.aluno.id && a.slot === slot));
    return R.podeAlocar(s2, ens.aluno, cursoId, slot);
  }

  function desenharEns() {
    const alvo = $('#ens');
    if (!alvo) return;
    const foco = document.activeElement && alvo.contains(document.activeElement) ? document.activeElement.id : null;
    const a = ens.aluno;
    const s = estadoEns();
    const faixa = R.faixaDaSerie(a.serie);
    const plano = R.PLANO[a.plano] || R.PLANO.avulso;
    const temAprof = plano.itens.some(([i]) => i === 'APROF');
    const vS = R.validar(s);
    const errosAluno = vS.erros.filter((e) => (e.alunoIds || []).includes(a.id));
    const prog = R.progresso(s, a);
    const nDias = R.DIAS.filter((d) => a.presenca[d.id]).length;
    const refCursos = [...new Set(a.contratos.flatMap((c) => (R.ITEM[c.item] || { cursos: [] }).cursos).filter((id) => (R.cursoPorId(s, id) || {}).cat === 'reforco'))];

    let h = cabModal(ens.novo ? 'Ensalar novo aluno' : 'Ensalamento · ' + esc(a.nome || 'aluno'), 'Identificador interno #' + esc(a.id) + '. Preencha os dados, os cursos e os dias e horários; depois escolha a atividade de cada horário ou use “Montar horário automaticamente”.');
    if (ens.nota) h += '<div class="explica"><strong>' + esc(ens.nota.titulo) + '</strong>' + ens.nota.p.map((x) => '<p>' + x + '</p>').join('') + '</div>';

    // 1. aluno
    h += '<div class="ens-sec"><h3><span class="passo">1</span> Aluno</h3><div class="linha">' +
      '<label class="campo largo"><span>Nome completo</span><input type="text" id="ens-nome" data-ens="nome" value="' + esc(a.nome) + '" placeholder="Nome do aluno" autocomplete="off"></label>' +
      '<label class="campo"><span>Série</span><select id="ens-serie" data-ens="serie">' + R.SERIES.map((x) => opt(x, x, a.serie === x)).join('') + '</select></label>' +
      '<label class="campo largo"><span>Plano</span><select id="ens-plano" data-ens="plano">' + opcoesPlano(a, faixa) + '</select></label>' +
      (temAprof ? '<label class="campo"><span>Aprofundamento do pacote</span><select id="ens-aprof" data-ens="aprof">' + opt('aprof-port', 'Português (seg e ter)', ens.aprof === 'aprof-port') + opt('aprof-mat', 'Matemática (qua e qui)', ens.aprof === 'aprof-mat') + '</select></label>' : '') +
      '<label class="campo"><span>Situação</span><select id="ens-sit" data-ens="situacao">' + opt('atual', 'Já frequenta o Center', a.situacao !== 'novo') + opt('novo', 'Aluno novo', a.situacao === 'novo') + '</select></label>' +
      '</div>' + (plano.faixa && plano.faixa !== faixa ? '<p class="erro-form">Este plano é de ' + esc(R.FAIXAS[plano.faixa]) + ' e o aluno está no ' + esc(a.serie) + '.</p>' : '') + '</div>';

    // 2. cursos
    const avulso = a.plano === 'avulso';
    h += '<div class="ens-sec"><h3><span class="passo">2</span> ' + (avulso ? 'Cursos avulsos' : 'Cursos contratados') + '</h3>';
    if (avulso) {
      h += '<p class="nota">Marque os cursos que o aluno comprou separadamente (ex.: só Aprofundamento em Português ou só em Matemática). Depois ajuste as horas por semana, se precisar.</p><div class="avulsos" role="group" aria-label="Cursos avulsos">';
      R.ITENS.filter((it) => it.id !== 'oficinas').forEach((it) => {
        const cs = it.cursos.map((id) => R.cursoPorId(s, id)).filter(Boolean);
        const c0 = cs[0];
        const serieOk = cs.some((x) => R.serieOk(x, a));
        if (!serieOk && c0.cat !== 'reforco') return;
        const on = a.contratos.some((c) => c.item === it.id);
        h += '<button type="button" class="av-op cat-' + c0.cat + (on ? ' on' : '') + '" data-acao="ens-toggle-item" data-item="' + it.id + '" aria-pressed="' + on + '"' + (serieOk || on ? '' : ' disabled') + '>' +
          '<span class="caixa" aria-hidden="true">' + (on ? '✓' : '') + '</span><span><strong>' + esc(R.nomeItem(s, it.id)) + '</strong><small>' + esc(!serieOk ? 'Outra série: o aluno está no ' + a.serie : c0.status === 'definido' ? (c0.obs || '') : 'horário a definir') + '</small></span></button>';
      });
      h += '</div>';
    } else h += '<p class="nota">Preenchido pelo pacote; dá para ajustar ou somar um curso avulso.</p>';
    h += '<div class="contratos">';
    a.contratos.forEach((c, i) => {
      const linha = prog.linhas[i];
      h += '<div class="contrato"><select id="ens-ct-' + i + '" data-ens-ct="' + i + '" data-campo="item" aria-label="Curso">' +
        R.ITENS.map((it) => {
          const ok = it.cursos.map((id) => R.cursoPorId(s, id)).filter(Boolean).some((x) => R.serieOk(x, a));
          return opt(it.id, R.nomeItem(s, it.id) + (ok ? '' : ' (outra série)'), c.item === it.id, !ok && c.item !== it.id);
        }).join('') + '</select>' +
        '<label class="inline"><input type="number" min="1" max="20" id="ens-ch-' + i + '" data-ens-ct="' + i + '" data-campo="horas" value="' + c.horas + '" aria-label="Horas por semana"> h/semana</label>' +
        (linha ? '<span class="' + (linha.falta ? 'meta-falta' : 'meta-ok') + ' num">' + linha.tem + '/' + linha.horas + 'h no horário' + (linha.falta && linha.aDefinir ? ' · horário a definir' : '') + '</span>' : '') +
        '<button type="button" class="btn peq" data-acao="ens-rem-ct" data-i="' + i + '">Remover</button></div>';
    });
    if (!a.contratos.length) h += '<p class="mudo">' + (avulso ? 'Nenhum curso marcado.' : 'Nenhum curso. Adicione abaixo.') + '</p>';
    h += '</div>' + (avulso ? '' : '<button type="button" class="btn peq" data-acao="ens-add-ct">+ Somar curso avulso ao pacote</button>') + '</div>';

    // 3. dias e horários
    h += '<div class="ens-sec"><h3><span class="passo">3</span> Dias e horários no Center</h3>' + (plano.turnos ? '<p class="nota">' + esc(plano.nome) + ': ' + plano.turnos + ' tardes por semana (14h às 17h ou 15h às 18h).</p>' : '') + '<div class="dias-ens">';
    R.DIAS.forEach((d) => {
      const p = a.presenca[d.id];
      h += '<div class="dia-ens' + (p ? ' on' : '') + '"><label class="chk-dia"><input type="checkbox" id="ens-pd-' + d.id + '" data-ens-dia="' + d.id + '" data-campo="vem"' + (p ? ' checked' : '') + '> ' + d.nome.replace('-feira', '') + '</label>' +
        (p ? '<div class="hs"><select id="ens-pe-' + d.id + '" data-ens-dia="' + d.id + '" data-campo="entrada" aria-label="Chega às">' + R.HORAS.map((x) => opt(x, 'chega ' + x + 'h', p.entrada === x)).join('') + '</select>' +
          '<select id="ens-ps-' + d.id + '" data-ens-dia="' + d.id + '" data-campo="saida" aria-label="Sai às">' + [15, 16, 17, 18].map((x) => opt(x, 'sai ' + x + 'h', p.saida === x, x <= p.entrada)).join('') + '</select></div>' +
          refCursos.map((id) => chipsReforco(s, d.id, p, id)).join('') : '<div class="hs mudo">não vem</div>') + '</div>';
    });
    if (refCursos.length) {
      h += '<p class="nota"><strong>Reforço:</strong> clique nas horas de cada dia para marcar (podem ser horas separadas, ex.: 14h e 17h). ' +
        refCursos.map((id) => { const lr = prog.linhas.find((l) => l.cursos.includes(id)); return lr ? esc(R.cursoPorId(s, id).curto) + ': <span class="' + (lr.falta ? 'meta-falta' : 'meta-ok') + '">' + lr.tem + '/' + lr.horas + 'h</span>' : ''; }).filter(Boolean).join(' · ') +
        '. As demais horas ficam livres até você marcar o reforço. No 6º ao 9º só aparecem os horários fixos de cada matéria.</p>';
    }
    h += '</div>' + (plano.turnos && nDias !== plano.turnos ? '<p class="meta-falta">O pacote prevê ' + plano.turnos + ' tardes; ' + (nDias === 1 ? 'está marcada 1' : 'estão marcadas ' + nDias) + '.</p>' : '') + '</div>';

    // 4. horário
    h += '<div class="ens-sec"><h3><span class="passo">4</span> Horário da semana</h3><p class="nota">Clique em um horário para escolher a atividade. Só ficam liberadas as opções sem choque, ofertadas nesse horário e com vaga.</p>' +
      '<div class="tab-simples-wrap"><table class="ens-grade"><thead><tr><th></th>' + R.DIAS.map((d) => '<th>' + d.curto + '</th>').join('') + '</tr></thead><tbody>';
    R.HORAS.forEach((hh) => {
      h += '<tr><th>' + R.faixaHora(hh) + '</th>';
      R.DIAS.forEach((d) => {
        const slot = R.slotId(d.id, hh);
        const pres = R.presente(a, slot);
        const al = ens.alocs.filter((x) => x.slot === slot);
        if (!pres && !al.length) { h += '<td class="eg-fora"><span class="sr">não vem</span></td>'; return; }
        const sel = ens.sel === slot;
        const errado = errosAluno.some((e) => e.slot === slot);
        const c = al[0] && R.cursoPorId(s, al[0].curso);
        h += '<td><button type="button" id="eg-' + slot + '" class="eg-cel' + (c ? ' cat-' + c.cat : ' eg-vazio') + (sel ? ' sel' : '') + (ens.novas.includes(slot) ? ' novo' : '') + (errado ? ' eg-erro' : '') + '" data-acao="ens-cel" data-slot="' + slot + '" aria-pressed="' + sel + '">' +
          (al.length > 1 ? '<strong>Choque</strong><small>' + esc(al.map((x) => rotuloCurso(R.cursoPorId(s, x.curso), x.curso)).join(' + ')) + '</small>'
            : c ? '<strong>' + esc(c.cat === 'intervalo' ? 'Intervalo' : c.curto) + '</strong><small>' + esc(R.nomeLocal(s, c.sala, R.zonaDoCurso(s, c))) + '</small>' : '<strong>Escolher</strong><small>sem atividade</small>') + '</button></td>';
      });
      h += '</tr>';
    });
    h += '</tbody></table></div>';
    if (ens.sel) h += painelOpcoes(s, ens.sel);
    h += '</div>';

    // resumo
    const semAt = R.slotsPresenca(a).filter((sl) => !ens.alocs.some((x) => x.slot === sl));
    const faltas = prog.linhas.filter((l) => l.falta > 0);
    h += '<div class="resumo-ens">';
    if (errosAluno.length) h += '<div class="alerta erro"><h3>Corrija antes de salvar</h3><ul>' + errosAluno.map((e) => '<li>' + esc(e.msg) + '</li>').join('') + '</ul></div>';
    if (faltas.length || semAt.length) {
      h += '<div class="alerta pend"><h3>Pendências</h3><ul>' +
        faltas.map((l) => {
          const motivo = (ens.pendentes || []).find((x) => x.item === l.item);
          return '<li>' + esc(l.nome) + ': faltam ' + l.falta + 'h' + (l.aDefinir ? ', horário ainda não definido na grade' : motivo ? ', ' + esc(motivo.motivo) : '') + '.</li>';
        }).join('') +
        (semAt.length ? '<li>Sem atividade: ' + esc(semAt.map(R.nomeSlot).join(', ')) + '.</li>' : '') + '</ul></div>';
    } else if (a.contratos.length && nDias) h += '<div class="alerta ok"><h3>Horário completo</h3>Todos os cursos encaixados, sem choque e com vaga.</div>';
    h += '</div>';
    if (ens.aviso) h += '<p class="caixa-nota" role="status">' + esc(ens.aviso) + '</p>';

    h += '<div class="modal-rod"><button type="button" class="btn" data-acao="ens-montar">Montar horário automaticamente</button>' +
      '<button type="button" class="btn" data-acao="ens-limpar">Limpar horário</button>' +
      (ens.novo ? '' : '<button type="button" class="btn perigo" data-acao="ens-excluir">' + (ens.confirmarExclusao ? 'Confirmar exclusão' : 'Excluir aluno') + '</button>') +
      '<button type="button" class="btn" data-acao="fechar-modal">Cancelar</button>' +
      '<button type="button" class="btn primario" data-acao="ens-salvar">' + (ens.novo ? 'Cadastrar aluno' : 'Salvar ensalamento') + '</button></div>';

    alvo.innerHTML = h;
    if (foco) { const el = document.getElementById(foco); if (el) el.focus(); }
  }

  function chipsReforco(s, dia, p, cursoId) {
    const curso0 = R.cursoPorId(s, cursoId);
    const horas = [];
    for (let hh = p.entrada; hh < p.saida; hh++) if (R.ofertado(curso0, R.slotId(dia, hh))) horas.push(hh);
    if (!horas.length) return '';
    let h = '<div class="ref-chips" role="group" aria-label="' + esc(curso0.curto) + ' na ' + esc(R.diaPorId(dia).nome) + '"><span>' + esc(curso0.curto) + '</span>';
    for (const hh of horas) {
      const slot = R.slotId(dia, hh);
      const atual = ens.alocs.filter((x) => x.slot === slot);
      const on = atual.some((x) => x.curso === cursoId);
      const outro = atual.map((x) => R.cursoPorId(s, x.curso)).find((c) => c && c.id !== cursoId && !['oficina', 'intervalo'].includes(c.cat));
      const motivo = on ? null : outro ? 'aluno já está em ' + outro.curto : motivoEns(s, cursoId, slot);
      h += '<button type="button" class="ref-chip' + (on ? ' on' : '') + '" data-acao="ens-ref" data-slot="' + slot + '" data-curso="' + cursoId + '" aria-pressed="' + on + '"' + (motivo ? ' disabled title="' + esc(motivo) + '"' : '') + '>' + hh + 'h</button>';
    }
    return h + '</div>';
  }

  function opcoesPlano(a, faixa) {
    const grupo = (rot, lista) => (lista.length ? '<optgroup label="' + esc(rot) + '">' + lista.map((p) => opt(p.id, p.nome, a.plano === p.id)).join('') + '</optgroup>' : '');
    const visiveis = R.PLANOS.filter((p) => p.id !== 'avulso' && (p.faixa === faixa || p.id === a.plano));
    return opt('avulso', 'Curso avulso (sem pacote)', a.plano === 'avulso') +
      grupo('Pacotes anuais', visiveis.filter((p) => p.id.startsWith('anual'))) + grupo('Pacotes semestrais', visiveis.filter((p) => p.id.startsWith('sem')));
  }

  function painelOpcoes(s, slot) {
    const a = ens.aluno;
    const atual = ens.alocs.find((x) => x.slot === slot);
    const contratados = [];
    a.contratos.forEach((c) => (R.ITEM[c.item] || { cursos: [c.item] }).cursos.forEach((id) => { if (!contratados.includes(id)) contratados.push(id); }));
    const outros = s.cursos.filter((c) => c.id !== 'intervalo' && !contratados.includes(c.id) && R.ofertado(c, slot) && R.serieOk(c, a)).map((c) => c.id);
    const botao = (cursoId, rotulo) => {
      const c = R.cursoPorId(s, cursoId);
      if (!c) return '';
      const motivo = motivoEns(s, cursoId, slot);
      const zona = R.zonaDoCurso(s, c);
      const ocup = R.ocupantes(s, slot, c.sala, zona, a.id).length;
      const cap = R.capacidade(s, c.sala, zona);
      const escolhido = atual && atual.curso === cursoId;
      return '<button type="button" class="op cat-' + c.cat + (escolhido ? ' escolhido' : '') + '" data-acao="ens-escolher" data-curso="' + c.id + '"' + (motivo ? ' disabled' : '') + (escolhido ? ' aria-current="true"' : '') + '>' +
        '<strong>' + esc(rotulo || c.nome) + (escolhido ? ' ✓' : '') + '</strong><small>' + (motivo ? 'Bloqueado: ' + esc(motivo) : esc(R.nomeLocal(s, c.sala, zona)) + ' · ' + (cap - ocup) + ' de ' + cap + ' lugares livres') + '</small></button>';
    };
    const { dia, hora } = R.lerSlot(slot);
    let h = '<div class="painel-op" role="group" aria-label="Opções para ' + esc(R.nomeSlot(slot)) + '"><div class="cabeca"><h4>' + esc(R.diaPorId(dia).nome) + ', ' + R.faixaHora(hora) + '</h4>' +
      '<button type="button" class="btn peq" data-acao="ens-fechar-op">Fechar opções</button></div>';
    if (!R.presente(a, slot)) h += '<p class="erro-form">O aluno não fica no Center neste horário. Ajuste os dias e horários ou deixe sem atividade.</p>';
    h += '<div class="ops">' + contratados.map((id) => botao(id)).join('') + botao('intervalo', 'Intervalo · lanche e descanso') + '</div>';
    if (outros.length) h += '<p class="nota">Outros cursos neste horário (não contratados):</p><div class="ops">' + outros.map((id) => botao(id)).join('') + '</div>';
    h += '<div class="ops"><button type="button" class="op op-vazio" data-acao="ens-escolher" data-curso="">Deixar sem atividade</button></div></div>';
    return h;
  }

  function montarEns(silencioso) {
    const s = estadoEns();
    const antes = ens.alocs.map((x) => x.slot);
    const r = R.montarHorario(s, ens.aluno.id, { intervalo: true });
    ens.alocs = R.alocacoesDoAluno(r.estado, ens.aluno.id).map((x) => ({ slot: x.slot, curso: x.curso }));
    ens.novas = ens.alocs.map((x) => x.slot).filter((x) => !antes.includes(x));
    ens.pendentes = r.pendentes;
    ens.aviso = ens.novas.length ? 'Montagem automática: ' + plural(ens.novas.length, 'horário preenchido', 'horários preenchidos') + ' (contorno tracejado). Nada foi salvo ainda.' : 'Nenhum horário livre pôde ser preenchido.';
    if (!silencioso) desenharEns();
  }

  function salvarEns() {
    const a = ens.aluno;
    a.nome = a.nome.trim().replace(/\s+/g, ' ');
    if (!a.nome) { ens.aviso = 'Informe o nome do aluno.'; desenharEns(); const n = $('#ens-nome'); if (n) n.focus(); return; }
    if (R.validar(estadoEns()).erros.some((e) => (e.alunoIds || []).includes(a.id))) { ens.aviso = 'Não dá para salvar com choque ou sala lotada. Corrija os horários marcados em vermelho.'; desenharEns(); return; }
    const novo = ens.novo;
    const id = a.id;
    rasc.alunos = rasc.alunos.filter((x) => x.id !== id).concat([R.clonar(a)]);
    rasc.alocacoes = rasc.alocacoes.filter((x) => x.alunoId !== id).concat(ens.alocs.map((x) => ({ alunoId: id, slot: x.slot, curso: x.curso })));
    if (novo) rasc.proximoId = Number(id) + 1;
    persistir();
    fecharModal();
    render();
    const errs = val.erros.filter((e) => (e.alunoIds || []).includes(id)).length;
    toast((novo ? a.nome + ' cadastrado(a) com o #' + id + '.' : 'Ensalamento de ' + a.nome + ' atualizado.') + (errs ? ' Atenção: há erros a corrigir.' : ' Clique em Salvar para guardar.'));
  }

  /* ---------- impressão e arquivos ---------- */

  function imprimir(html) {
    if (EMBUTIDO) { toast('A impressão fica bloqueada nesta visualização. Abra o index.html do projeto no navegador para imprimir.'); return; }
    const area = $('#impressao');
    area.innerHTML = html;
    const limpar = () => { area.innerHTML = ''; window.removeEventListener('afterprint', limpar); };
    window.addEventListener('afterprint', limpar);
    window.print();
  }
  const cabImpressao = (titulo) => '<h1>' + esc(titulo) + '</h1><p class="sub">Ensina Mais Turma da Mônica · Center Petrolina · impresso em ' + new Date().toLocaleDateString('pt-BR') + (sujo() ? ' · inclui alterações não salvas' : '') + (rasc.alunos.some((a) => a.demo) ? ' · DEMONSTRAÇÃO: alunos fictícios' : '') + '</p>';

  function impressaoPlanner() {
    let h = cabImpressao('Planner · ' + R.diaPorId(ui.dia).nome) + '<table><thead><tr><th style="width:52mm">Aluno</th>' + R.HORAS.map((hh) => '<th>' + R.faixaHora(hh) + '</th>').join('') + '</tr></thead><tbody>';
    alunosDoDia(ui.dia).forEach((a) => {
      h += '<tr><th>' + esc(nomeAluno(a)) + '<br><small>' + esc(a.serie) + '</small></th>' + R.HORAS.map((hh) => {
        const slot = R.slotId(ui.dia, hh);
        const al = R.alocacaoEm(rasc, a.id, slot);
        if (al.length) return '<td>' + al.map((x) => { const c = curso(x.curso); return '<strong>' + esc(rotuloCurso(c, x.curso)) + '</strong> · ' + esc(localCurso(c)); }).join('<br>') + '</td>';
        return R.presente(a, slot) ? '<td class="sem">SEM ATIVIDADE</td>' : '<td class="fechada"></td>';
      }).join('') + '</tr>';
    });
    return h + '</tbody></table>';
  }

  function impressaoSalas() {
    const cols = colunasSalas();
    let h = cabImpressao('Salas · ' + R.diaPorId(ui.dia).nome) + '<table><thead><tr><th style="width:18mm">Horário</th>' + cols.map((c) => '<th>' + esc(c.titulo) + '<br><small>' + esc(c.sub) + '</small></th>').join('') + '</tr></thead><tbody>';
    R.HORAS.forEach((hh) => {
      const slot = R.slotId(ui.dia, hh);
      h += '<tr><th>' + R.faixaHora(hh) + '</th>' + cols.map((col) => {
        const ids = R.ocupantes(rasc, slot, col.sala, col.zona);
        const cs = cursosDaColuna(col).filter((c) => R.ofertado(c, slot));
        return '<td><span class="atv">' + esc(cs.map((c) => rotuloCurso(c)).join(' · ') || '—') + (cs.length || ids.length ? ' · ' + ids.length + '/' + R.capacidade(rasc, col.sala, col.zona) : '') + '</span>' +
          (ids.length ? '<div class="nomes">' + ids.map((id) => esc(mapa[id] ? nomeAluno(mapa[id]) : id)).join(' · ') + '</div>' : '') + '</td>';
      }).join('') + '</tr>';
    });
    return h + '</tbody></table>';
  }

  function baixar(nome, conteudo, tipo) {
    try {
      const url = URL.createObjectURL(new Blob([conteudo], { type: tipo }));
      const link = document.createElement('a'); link.href = url; link.download = nome;
      document.body.appendChild(link); link.click();
      setTimeout(() => { URL.revokeObjectURL(url); link.remove(); }, 500);
    } catch (e) { toast('Não foi possível baixar o arquivo neste navegador.'); }
  }
  function copiar(texto, msg) {
    const fallback = () => { abrirModal(cabModal('Copiar texto', 'Selecione e copie (Ctrl+C).') + '<textarea id="copia-texto" rows="16" style="width:100%">' + esc(texto) + '</textarea>'); const t = $('#copia-texto'); if (t) { t.focus(); t.select(); } };
    try { navigator.clipboard.writeText(texto).then(() => toast(msg), fallback); } catch (e) { fallback(); }
  }
  const arquivoSeguro = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^\w-]+/g, '-').toLowerCase();

  /* ---------- ações ---------- */

  function novoDemo(extra) {
    return Object.assign({ id: novoId(), nome: '', serie: '2º ano', plano: 'avulso', contratos: [], presenca: presencaVazia(), situacao: 'novo', obs: '', demo: true }, extra);
  }

  const acoes = {
    'dia': (el) => { ui.dia = el.dataset.dia; render(); },
    'ir-salas': (el) => { ui.dia = el.dataset.dia; irPara('salas'); },
    'cartao': (el) => abrirCartao(el.dataset.aluno),
    'ensalar': (el) => abrirEnsalamento(el.dataset.aluno, el.dataset.slot ? { sel: el.dataset.slot } : null),
    'novo-aluno': () => abrirEnsalamento(null),
    'fechar-modal': fecharModal,
    'salvar': salvar,
    'descartar': descartar,
    'restaurar-demo': () => { substituir(D.criarDemo()); toast('Demonstração carregada no rascunho. Salve para manter ou descarte para voltar.'); },
    'imprimir-planner': () => imprimir(impressaoPlanner()),
    'imprimir-salas': () => imprimir(impressaoSalas()),
    'imprimir-aluno': (el) => { const a = mapa[el.dataset.aluno]; imprimir(cabImpressao(nomeAluno(a) + ' · ' + a.serie) + '<p class="sub">' + esc(nomePlano(a)) + ' · Dias no Center: ' + esc(diasTexto(a)) + '</p>' + resumoCursosHTML(a) + '<br>' + gradeAlunoHTML(rasc, a)); },
    'copiar-aluno': (el) => copiar(textoAluno(mapa[el.dataset.aluno]), 'Resumo copiado.'),
    'csv-aluno': (el) => {
      const a = mapa[el.dataset.aluno];
      const linhas = [['Dia', 'Horário', 'Atividade', 'Sala']];
      R.DIAS.forEach((d) => R.HORAS.forEach((hh) => {
        const slot = R.slotId(d.id, hh);
        const al = R.alocacaoEm(rasc, a.id, slot);
        al.forEach((x) => { const c = curso(x.curso); linhas.push([d.nome, R.faixaHora(hh), c ? c.nome : x.curso, localCurso(c)]); });
        if (!al.length && R.presente(a, slot)) linhas.push([d.nome, R.faixaHora(hh), 'Sem atividade', '']);
      }));
      baixar('horario-' + a.id + '-' + arquivoSeguro(a.nome) + '.csv', '﻿' + linhas.map((l) => l.map((c) => '"' + String(c).replace(/"/g, '""') + '"').join(';')).join('\r\n'), 'text/csv;charset=utf-8');
    },
    'exportar-json': () => {
      const c = JSON.stringify(rasc, null, 2);
      if (EMBUTIDO) { copiar(c, 'Backup copiado em texto (JSON).'); return; }
      baixar('ensalamento-backup-' + new Date().toISOString().slice(0, 10) + '.json', c, 'application/json');
    },
    'importar-json': () => {
      let inp = $('#arquivo-backup');
      if (!inp) {
        inp = document.createElement('input'); inp.type = 'file'; inp.accept = '.json,application/json'; inp.id = 'arquivo-backup'; inp.hidden = true;
        document.body.appendChild(inp);
        inp.addEventListener('change', () => {
          const f = inp.files && inp.files[0]; if (!f) return;
          const r = new FileReader();
          r.onload = () => {
            try { const o = JSON.parse(r.result); if (!estadoValido(o)) throw new Error('formato'); substituir(o); toast('Backup importado para o rascunho. Confira e salve.'); }
            catch (e) { toast('Arquivo inválido: escolha um backup exportado por este sistema.'); }
            inp.value = '';
          };
          r.readAsText(f);
        });
      }
      inp.click();
    },

    // ensalamento
    'ens-cel': (el) => { ens.sel = ens.sel === el.dataset.slot ? null : el.dataset.slot; desenharEns(); const p = $('.painel-op'); if (p && p.scrollIntoView) p.scrollIntoView({ block: 'nearest' }); },
    'ens-fechar-op': () => { ens.sel = null; desenharEns(); },
    'ens-escolher': (el) => {
      const slot = ens.sel;
      ens.alocs = ens.alocs.filter((x) => x.slot !== slot);
      if (el.dataset.curso) ens.alocs.push({ slot, curso: el.dataset.curso });
      ens.novas = ens.novas.filter((x) => x !== slot);
      ens.aviso = null;
      // segue para o próximo horário sem atividade do mesmo dia
      const { dia, hora } = R.lerSlot(slot);
      ens.sel = R.slotsPresenca(ens.aluno).find((x) => R.lerSlot(x).dia === dia && R.lerSlot(x).hora > hora && !ens.alocs.some((y) => y.slot === x)) || null;
      desenharEns();
    },
    'ens-montar': () => montarEns(false),
    'ens-limpar': () => { ens.alocs = []; ens.novas = []; ens.pendentes = null; ens.aviso = 'Horário limpo. Nada foi salvo ainda.'; desenharEns(); },
    'ens-add-ct': () => { ens.aluno.contratos.push({ item: R.faixaDaSerie(ens.aluno.serie) === '69' ? 'reforco-69-port' : 'reforco-15', horas: 2 }); desenharEns(); },
    'ens-ref': (el) => {
      const slot = el.dataset.slot; const c = el.dataset.curso;
      const on = ens.alocs.some((x) => x.slot === slot && x.curso === c);
      ens.alocs = ens.alocs.filter((x) => x.slot !== slot || (!on && !['leitura', 'socio', 'intervalo'].includes(x.curso) && x.curso !== c));
      if (!on) ens.alocs.push({ slot, curso: c });
      ens.novas = ens.novas.filter((x) => x !== slot);
      ens.aviso = null;
      desenharEns();
    },
    'ens-toggle-item': (el) => {
      const a = ens.aluno; const it = el.dataset.item;
      const i = a.contratos.findIndex((c) => c.item === it);
      if (i >= 0) {
        a.contratos.splice(i, 1);
        const cursos = (R.ITEM[it] || { cursos: [it] }).cursos;
        ens.alocs = ens.alocs.filter((x) => !cursos.includes(x.curso));
      } else {
        const c = R.cursoPorId(rasc, (R.ITEM[it] || { cursos: [it] }).cursos[0]);
        a.contratos.push({ item: it, horas: (c && c.carga) || 2 });
      }
      ens.aviso = null;
      desenharEns();
    },
    'ens-rem-ct': (el) => { ens.aluno.contratos.splice(Number(el.dataset.i), 1); desenharEns(); },
    'ens-salvar': salvarEns,
    'ens-excluir': () => {
      if (!ens.confirmarExclusao) { ens.confirmarExclusao = true; desenharEns(); return; }
      const id = ens.aluno.id; const nome = ens.aluno.nome;
      rasc.alunos = rasc.alunos.filter((a) => a.id !== id);
      rasc.alocacoes = rasc.alocacoes.filter((a) => a.alunoId !== id);
      persistir(); fecharModal(); render();
      toast(nome + ' foi excluído(a) do rascunho. Use “Descartar alterações” para desfazer.');
    },

    // situações de teste
    'demo1': () => {
      abrirEnsalamento(null, {
        aluno: novoDemo({ nome: 'Laura Menezes', serie: '2º ano', plano: 'anual-13-2', contratos: R.contratosDoPlano('anual-13-2', 'aprof-port'),
          presenca: Object.assign(presencaVazia(), { seg: { entrada: 14, saida: 17 }, qua: { entrada: 14, saida: 17 } }) }),
        montarAoAbrir: true,
        nota: { titulo: 'Situação 1 · Ensalar aluno novo', p: [
          'Laura (fictícia), 2º ano, Pacote Anual 1º ao 3º de 2 tardes, vem segunda e quarta das 14h às 17h.',
          'O sistema encaixou o Aprofundamento (Português, na segunda). O reforço fica livre para você marcar: no passo 3, clique nas horas do reforço (ex.: segunda 16h e quarta 14h).',
          'Depois clique em “Montar horário automaticamente” de novo: as horas que sobrarem viram Oficina (Leitura ou Socioemocional). Para Matemática, troque o “Aprofundamento do pacote”.'] },
      });
    },
    'demo2': () => {
      abrirEnsalamento(null, {
        aluno: novoDemo({ nome: 'Tiago Rocha', serie: '6º ano', plano: 'avulso', contratos: [{ item: 'aprof-port', horas: 2 }, { item: 'reforco-69-port', horas: 2 }],
          presenca: Object.assign(presencaVazia(), { seg: { entrada: 14, saida: 17 } }) }),
        alocs: [{ slot: 'seg-14', curso: 'aprof-port' }, { slot: 'seg-15', curso: 'aprof-port' }, { slot: 'seg-14', curso: 'reforco-69-port' }, { slot: 'seg-15', curso: 'reforco-69-port' }],
        sel: 'seg-14',
        nota: { titulo: 'Situação 2 · Choque de horário', p: [
          'Tiago (fictício), 6º ano, comprou Aprofundamento em Português e Reforço de Português (6º ao 9º), e vem na segunda das 14h às 17h. Os dois cursos foram marcados juntos às 14h e às 15h.',
          'O sistema acusa o choque em vermelho e não deixa salvar. Nas opções de Seg 14h, cada curso só pode ser escolhido sozinho: escolher um tira o outro.',
          'Saída: escolha Aprofundamento em Português em Seg 14h e 15h. O Reforço de Português também tem turma na terça, das 15h às 17h: marque a terça no passo 3 (chega 15h) e clique nas horas do reforço.'] },
      });
    },
    'demo3': () => {
      abrirEnsalamento(null, {
        aluno: novoDemo({ nome: 'Beatriz Lopes', serie: '3º ano', plano: 'avulso', contratos: [{ item: 'reforco-15', horas: 2 }],
          presenca: Object.assign(presencaVazia(), { ter: { entrada: 15, saida: 17 } }) }),
        sel: 'ter-16',
        nota: { titulo: 'Situação 3 · Sala lotada', p: [
          'Beatriz (fictícia), 3º ano, quer Reforço na terça, das 15h às 17h.',
          'Às 16h a sala do Reforço 1º ao 5º já está com 5 de 5 alunos: a opção aparece bloqueada como lotada. Às 15h ainda há lugar.',
          'O Reforço 6º ao 9º é outra sala, com lugares próprios, e não entra nessa conta. A capacidade de cada sala pode ser ajustada em “Cursos e horários”.'] },
      });
    },
  };

  document.addEventListener('click', (e) => {
    const el = e.target.closest('[data-acao]');
    if (!el || el.disabled) return;
    const f = acoes[el.dataset.acao];
    if (f) { e.preventDefault(); f(el, e); }
  });

  /* ---------- campos ---------- */

  document.addEventListener('input', (e) => {
    const t = e.target;
    if (t.dataset.ui === 'busca') { ui.busca = t.value; render(); return; }
    if (ens && t.dataset.ens === 'nome') ens.aluno.nome = t.value;
  });

  document.addEventListener('change', (e) => {
    const t = e.target;
    if (t.dataset.ui === 'faixa') { ui.faixa = t.value; render(); return; }
    if (ens && t.dataset.ens && t.dataset.ens !== 'nome') {
      const a = ens.aluno;
      const campo = t.dataset.ens;
      if (campo === 'serie') {
        a.serie = t.value;
        const p = R.PLANO[a.plano];
        ens.aviso = p && p.faixa && p.faixa !== R.faixaDaSerie(a.serie) ? 'O plano escolhido não é desta série. Escolha outro plano.' : null;
      } else if (campo === 'plano') {
        a.plano = t.value;
        if (a.plano !== 'avulso') a.contratos = R.contratosDoPlano(a.plano, ens.aprof);
        else { a.contratos = []; ens.aviso = 'Curso avulso: marque no passo 2 os cursos que o aluno comprou.'; }
        const validos = new Set(a.contratos.flatMap((c) => (R.ITEM[c.item] || { cursos: [c.item] }).cursos).concat(['intervalo']));
        ens.alocs = ens.alocs.filter((x) => validos.has(x.curso));
      } else if (campo === 'aprof') {
        const antigo = ens.aprof === 'aprof-port' ? 'aprof-mat' : 'aprof-port';
        ens.aprof = t.value;
        a.contratos.forEach((c) => { if (c.item === 'aprof-port' || c.item === 'aprof-mat') c.item = ens.aprof; });
        // tira o aprofundamento antigo (e as oficinas de encaixe) e remonta, priorizando o novo aprofundamento
        const sai = new Set([antigo, ens.aprof === 'aprof-port' ? 'aprof-mat' : 'aprof-port', 'leitura', 'socio', 'intervalo']);
        if (ens.alocs.some((x) => x.curso === antigo || x.curso === 'aprof-port' || x.curso === 'aprof-mat')) {
          ens.alocs = ens.alocs.filter((x) => !sai.has(x.curso));
          montarEns(true);
          ens.aviso = 'Aprofundamento trocado para ' + (ens.aprof === 'aprof-mat' ? 'Matemática' : 'Português') + ': o horário foi remontado (contorno tracejado). Nada foi salvo ainda.';
        }
      } else if (campo === 'situacao') a.situacao = t.value;
      desenharEns();
      return;
    }
    if (ens && t.dataset.ensCt !== undefined) {
      const c = ens.aluno.contratos[Number(t.dataset.ensCt)];
      if (t.dataset.campo === 'item') c.item = t.value; else c.horas = Math.max(1, Math.min(20, Number(t.value) || 1));
      desenharEns();
      return;
    }
    if (ens && t.dataset.ensDia) {
      const d = t.dataset.ensDia;
      const p = ens.aluno.presenca;
      if (t.dataset.campo === 'vem') p[d] = t.checked ? { entrada: 14, saida: 17 } : null;
      else if (p[d]) {
        p[d][t.dataset.campo] = Number(t.value);
        if (p[d].saida <= p[d].entrada) p[d].saida = Math.min(18, p[d].entrada + 1);
      }
      const antes = ens.alocs.length;
      ens.alocs = ens.alocs.filter((x) => R.presente(ens.aluno, x.slot));
      if (ens.sel && !R.presente(ens.aluno, ens.sel)) ens.sel = null;
      ens.aviso = ens.alocs.length < antes ? plural(antes - ens.alocs.length, 'atividade removida', 'atividades removidas') + ' porque o aluno não fica mais nesse horário.' : null;
      desenharEns();
      return;
    }
    if (t.dataset.cap) {
      mudar((s) => {
        const sala = s.salas.find((x) => x.id === t.dataset.cap);
        const v = Math.max(0, Math.min(40, Number(t.value) || 0));
        if (t.dataset.zona) sala.zonas.find((z) => z.id === t.dataset.zona).capacidade = v; else sala.capacidade = v;
      });
      return;
    }
    if (t.dataset.cursoStatus) {
      mudar((s) => { s.cursos.find((c) => c.id === t.dataset.cursoStatus).status = t.value; });
      return;
    }
    if (t.dataset.ofertaCurso) {
      mudar((s) => {
        const c = s.cursos.find((x) => x.id === t.dataset.ofertaCurso);
        const marcados = new Set(R.TODOS_SLOTS.filter((sl) => R.ofertado(Object.assign({}, c, { status: 'definido' }), sl)));
        if (t.checked) marcados.add(t.dataset.slot); else marcados.delete(t.dataset.slot);
        c.janelas = [];
        R.DIAS.forEach((d) => {
          let ini = null;
          R.HORAS.concat([R.FECHAMENTO]).forEach((hh) => {
            const on = hh < R.FECHAMENTO && marcados.has(R.slotId(d.id, hh));
            if (on && ini === null) ini = hh;
            if (!on && ini !== null) { c.janelas.push({ dia: d.id, inicio: ini, fim: hh }); ini = null; }
          });
        });
      });
    }
  });

  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !$('#modal').hidden) fecharModal(); });
  window.addEventListener('hashchange', lerHash);
  lerHash();
})();
