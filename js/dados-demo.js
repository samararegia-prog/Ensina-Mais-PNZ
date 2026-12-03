/*
 * Dados de DEMONSTRAÇÃO — todos os alunos são fictícios.
 * Cursos, salas e horários seguem a Grade de Horários 2027 e os pacotes 2027.
 */
(function (exportar) {
  'use strict';
  const R = typeof module !== 'undefined' && module.exports ? require('./regras.js') : window.Regras;

  // [nome, série, plano, curso Turma da Mônica (APROF), dias "seg:14-17 qua:14-17", itens avulsos "aprof-port:2 robotica:2", situação]
  const ALUNOS = [
    ['Olívia Martins', 'Educação Infantil', 'anual-alfab-2', '', 'ter:14-17 sex:14-17', '', 'novo'],
    ['Pedro Lucas Dias', '1º ano', 'anual-alfab-2', '', 'ter:15-18 sex:15-18', '', 'novo'],
    ['Rafaela Cardoso', '1º ano', 'anual-alfab-2', '', 'ter:14-17 sex:14-17', '', 'atual'],
    ['Ana Clara Souza', '2º ano', 'anual-13-2', 'aprof-port', 'seg:14-17 qua:14-17', '', 'atual'],
    ['Bruno Henrique Lima', '3º ano', 'anual-13-3', 'aprof-mat', 'seg:14-17 qua:14-17 qui:14-17', '', 'atual'],
    ['Caio Ferreira', '3º ano', 'anual-13-4', 'aprof-port', 'seg:14-17 ter:14-17 qua:14-17 qui:14-17', '', 'atual'],
    ['Davi Nascimento', '2º ano', 'sem-13-2', '', 'seg:15-18 qua:15-18', '', 'novo'],
    ['Giovana Ribeiro', '1º ano', 'anual-13-2', 'aprof-mat', 'qua:15-18 qui:15-18', '', 'novo'],
    ['Heitor Carvalho', '3º ano', 'sem-13-3', '', 'ter:14-17 qua:14-17 qui:14-17', '', 'atual'],
    ['Eduarda Santos', '4º ano', 'avulso', '', 'seg:14-16 ter:14-16', 'aprof-port:2 robotica:2', 'atual'],
    ['Felipe Araújo', '5º ano', 'anual-45-2', 'aprof-mat', 'qua:14-17 qui:14-17', '', 'atual'],
    ['Isabela Rocha', '4º ano', 'anual-45-3', 'aprof-port', 'seg:14-17 ter:14-17 qua:14-17', '', 'atual'],
    ['João Pedro Alves', '5º ano', 'anual-45-4', 'aprof-mat', 'ter:14-17 qua:14-17 qui:14-17 sex:14-17', '', 'novo'],
    ['Kauã Mendes', '4º ano', 'anual-45-2', 'aprof-port', 'seg:15-18 ter:15-18', '', 'novo'],
    ['Larissa Gomes', '5º ano', 'sem-45-3', '', 'ter:14-17 qua:14-17 qui:14-17', '', 'atual'],
    ['Manuela Costa', '4º ano', 'avulso', '', 'seg:14-16 qua:14-16', 'reforco-15:4', 'atual'],
    ['Lucas Oliveira', '6º ano', 'avulso', '', 'seg:14-16 qua:14-16', 'reforco-69-port:2 reforco-69-mat:2', 'atual'],
    ['Lucas Oliveira', '8º ano', 'avulso', '', 'qua:14-16 qui:14-16', 'reforco-69-mat:2 reforco-69-cien:2', 'atual'],
    ['Matheus Prado', '7º ano', 'avulso', '', 'ter:15-17', 'reforco-69-port:2', 'atual'],
    ['Natália Duarte', '9º ano', 'avulso', '', 'qui:15-17 sex:14-16', 'reforco-69-mat:2 robotica:2', 'atual'],
    ['Otávio Brandão', '6º ano', 'avulso', '', 'qua:14-16 qui:14-16', 'aprof-mat:2 reforco-69-cien:2', 'novo'],
    ['Sofia Tavares', '7º ano', 'avulso', '', 'sex:14-18', 'robotica:2 prog:2', 'novo'],
  ];

  function presenca(txt) {
    const p = {};
    R.DIAS.forEach((d) => { p[d.id] = null; });
    txt.split(' ').filter(Boolean).forEach((t) => {
      const [dia, faixa] = t.split(':');
      const [e, s] = faixa.split('-').map(Number);
      p[dia] = { entrada: e, saida: s };
    });
    return p;
  }

  function criarDemo() {
    let estado = R.estadoInicial();
    ALUNOS.forEach(([nome, serie, plano, aprof, dias, itens, situacao], i) => {
      const id = String(i + 1).padStart(3, '0');
      const contratos = plano === 'avulso'
        ? itens.split(' ').filter(Boolean).map((t) => { const [item, h] = t.split(':'); return { item, horas: Number(h) }; })
        : R.contratosDoPlano(plano, aprof);
      estado.alunos.push({ id, nome, serie, plano, contratos, presenca: presenca(dias), situacao, obs: '', demo: true });
    });
    estado.proximoId = ALUNOS.length + 1;
    // Monta o horário de todos, um por um, na ordem do cadastro (na demonstração o reforço também é encaixado automaticamente).
    estado.alunos.forEach((a) => { estado = R.montarHorario(estado, a.id, { intervalo: true, reforco: true }).estado; });
    return estado;
  }

  exportar.criarDemo = criarDemo;
})(typeof module !== 'undefined' && module.exports ? module.exports : (window.DadosDemo = {}));
