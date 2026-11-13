/*
 * Dados de DEMONSTRAÇÃO — todos os nomes e horários são fictícios.
 * Servem só para testar o protótipo. Não use nomes reais aqui.
 */
(function (exportar) {
  'use strict';
  const R = typeof module !== 'undefined' && module.exports ? require('./regras.js') : window.Regras;

  // Grade semanal de exemplo: [Apoio, Reforço, Oficinas, Brinquedoteca, Robótica]
  // ? = atividade ainda não definida · X = sala fechada
  const GRADE = {
    seg: { 14: 'P P L B X', 15: 'M M S B X', 16: 'P C S B X', 17: '? M X X X' },
    ter: { 14: 'A M L B X', 15: 'P P S B X', 16: 'M M ? B R', 17: '? P X X X' },
    qua: { 14: 'P M S B X', 15: 'A C S B X', 16: '? M L B X', 17: '? M X X X' },
    qui: { 14: 'M P L B X', 15: 'A C S B X', 16: 'M P L B R', 17: '? C X X X' },
    sex: { 14: '? M ? B X', 15: '? P ? B X', 16: '? M ? B X', 17: 'X ? X X X' },
  };
  const COD = {
    P: 'Português', M: 'Matemática', A: 'Alfabetização', C: 'Ciências',
    L: 'Passaporte da Leitura', S: 'Oficina Socioemocional', B: 'Brinquedoteca', R: 'Robótica',
  };
  const RESP = { apoio: 'Prof.ª Marta', reforco: 'Prof. Renato', oficinas: 'Prof.ª Lúcia', brinquedoteca: 'Tia Rosa', robotica: 'Prof. Diego' };

  // Pacote: [id, nome, série, curso, grupo, subgrupo, situação]
  const PACOTE = [
    ['001', 'Ana Clara Souza', '5º ano', 'apoio-port', 'G1', 'A', 'atual'],
    ['002', 'Bruno Henrique Lima', '4º ano', 'apoio-port', 'G1', 'A', 'atual'],
    ['003', 'Caio Ferreira', '5º ano', 'apoio-port', 'G1', 'A', 'atual'],
    ['004', 'Lucas Oliveira', '4º ano', 'apoio-port', 'G1', 'A', 'atual'],
    ['005', 'Davi Nascimento', '5º ano', 'apoio-port', 'G1', 'A', 'atual'],
    ['006', 'Eduarda Santos', '4º ano', 'apoio-port', 'G1', 'B', 'atual'],
    ['007', 'Felipe Araújo', '5º ano', 'apoio-port', 'G1', 'B', 'atual'],
    ['008', 'Giovana Ribeiro', '4º ano', 'apoio-port', 'G1', 'B', 'atual'],
    ['009', 'Heitor Carvalho', '4º ano', 'apoio-port', 'G1', 'B', 'atual'],
    ['010', 'Isabela Rocha', '5º ano', 'apoio-port', 'G1', 'B', 'atual'],
    ['011', 'João Pedro Alves', '3º ano', 'apoio-mat', 'G2', 'A', 'novo'],
    ['012', 'Kauã Mendes', '4º ano', 'apoio-mat', 'G2', 'A', 'novo'],
    ['013', 'Larissa Gomes', '3º ano', 'apoio-mat', 'G2', 'A', 'novo'],
    ['014', 'Manuela Costa', '5º ano', 'apoio-mat', 'G2', 'A', 'novo'],
    ['015', 'Nicolas Barbosa', '4º ano', 'apoio-mat', 'G2', 'A', 'novo'],
    ['016', 'Olívia Martins', '1º ano', 'alfab', 'G2', 'B', 'novo'],
    ['017', 'Pedro Lucas Dias', '2º ano', 'alfab', 'G2', 'B', 'novo'],
    ['018', 'Rafaela Cardoso', '1º ano', 'alfab', 'G2', 'B', 'novo'],
    ['019', 'Samuel Teixeira', '2º ano', 'alfab', 'G2', 'B', 'novo'],
    ['020', 'Valentina Moura', '1º ano', 'alfab', 'G2', 'B', 'novo'],
  ];

  // Rotina de cada subgrupo nos 12 blocos (seg14, seg15, seg16, ter14 … qui16).
  // AP Apoio · RF Reforço · OF Oficinas · BR Brinquedoteca · -- sem alocação
  const ROTINA = {
    'G1-A': 'BR RF AP OF AP BR OF RF BR OF OF RF',
    'G1-B': 'RF BR AP OF RF BR AP OF RF OF OF BR',
    'G2-A': 'OF AP RF BR OF AP -- BR OF RF BR BR',
    'G2-B': 'OF BR OF AP OF RF -- AP BR BR RF OF',
  };
  const SALA_COD = { AP: 'apoio', RF: 'reforco', OF: 'oficinas', BR: 'brinquedoteca', RB: 'robotica' };

  // Avulsos: [id, nome, série, contratos, robótica, horários "slot:sala"]
  const AVULSOS = [
    ['021', 'Arthur Pires', '5º ano', ['reforco:Matemática'], true, 'seg-15:RF qua-14:RF ter-16:RB sex-14:RF'],
    ['022', 'Beatriz Lopes', '6º ano', ['reforco:Matemática'], false, 'seg-15:RF qua-14:RF qua-16:RF sex-14:RF'],
    ['023', 'Cecília Monteiro', '5º ano', ['reforco:Matemática'], false, 'seg-15:RF qua-14:RF qua-17:RF'],
    ['024', 'Daniel Freitas', '7º ano', ['reforco:Matemática'], false, 'ter-14:RF qua-14:RF seg-17:RF'],
    ['025', 'Lucas Oliveira', '6º ano', ['reforco:Matemática'], false, 'ter-14:RF qua-14:RF seg-17:RF'],
    ['026', 'Emanuelly Castro', '4º ano', ['reforco:Matemática'], false, 'ter-14:RF qua-14:RF qua-17:RF'],
    ['027', 'Gabriel Cunha', '6º ano', ['reforco:Matemática'], false, 'ter-14:RF qua-14:RF sex-16:RF'],
    ['028', 'Helena Batista', '7º ano', ['reforco:Matemática'], false, 'ter-16:RF qua-16:RF seg-17:RF sex-16:RF'],
    ['029', 'Igor Siqueira', '3º ano', ['reforco:Português'], false, 'seg-14:RF ter-15:RF qui-14:RF ter-17:RF'],
    ['030', 'Júlia Correia', '4º ano', ['reforco:Português'], false, 'seg-14:RF ter-15:RF qui-14:RF qui-16:RF sex-15:RF'],
    ['031', 'Lorena Viana', '5º ano', ['reforco:Português', 'reforco:Ciências'], false, 'ter-15:RF qui-14:RF qui-15:RF qui-16:RF sex-15:RF'],
    ['032', 'Matheus Prado', '6º ano', ['reforco:Ciências'], false, 'seg-16:RF qua-15:RF qui-15:RF qui-17:RF'],
    ['033', 'Natália Duarte', '5º ano', ['reforco:Ciências'], false, 'seg-16:RF qua-15:RF qui-15:RF'],
    ['034', 'Otávio Brandão', '3º ano', ['apoio:Matemática'], false, 'qui-14:AP qui-16:AP'],
    ['035', 'Pietra Fonseca', '1º ano', ['apoio:Alfabetização'], false, 'qui-15:AP'],
    ['036', 'Rafael Moraes', '8 a 10 anos', [], true, 'ter-16:RB qui-16:RB'],
    ['037', 'Sofia Tavares', '8 a 10 anos', [], true, 'ter-16:RB qui-16:RB'],
    ['038', 'Thiago Neves', '10 a 12 anos', [], true, 'ter-16:RB qui-16:RB'],
  ];

  function criarDemo() {
    const ofertas = {};
    R.DIAS.forEach((d) => R.HORAS.forEach((h) => {
      const slot = R.slotId(d.id, h);
      const cods = GRADE[d.id][h].split(' ');
      ofertas[slot] = {};
      R.SALAS.forEach((sala, i) => {
        const c = cods[i];
        const status = c === 'X' ? 'fechada' : c === '?' ? 'indefinida' : 'aberta';
        ofertas[slot][sala.id] = {
          status,
          atividade: status === 'aberta' ? COD[c] : '',
          capacidade: 10,
          responsavel: status === 'aberta' ? RESP[sala.id] : '',
          demo: true,
        };
      });
    }));
    // Aviso de exemplo: mesma responsável em duas salas na quinta, 15h.
    ofertas['qui-15'].oficinas.responsavel = 'Tia Rosa';

    const alunos = [];
    const alocacoes = [];
    PACOTE.forEach(([id, nome, serie, curso, grupo, subgrupo, situacao]) => {
      alunos.push({ id, nome, serie, modalidade: 'pacote', curso, contratos: [], robotica: id === '003', grupo, subgrupo, situacao,
        disponibilidade: R.SLOTS_PACOTE.slice(), demo: true });
      ROTINA[grupo + '-' + subgrupo].split(' ').forEach((cod, i) => {
        if (cod === '--') return;
        const slot = R.SLOTS_PACOTE[i];
        let sala = SALA_COD[cod];
        if (id === '003' && slot === 'ter-16') sala = 'robotica'; // Robótica contratada como adicional
        alocacoes.push({ alunoId: id, slot, sala });
      });
    });
    AVULSOS.forEach(([id, nome, serie, contratos, robotica, horarios]) => {
      const slots = [];
      horarios.split(' ').forEach((h) => {
        const [slot, cod] = h.split(':');
        slots.push(slot);
        alocacoes.push({ alunoId: id, slot, sala: SALA_COD[cod] });
      });
      alunos.push({ id, nome, serie, modalidade: 'avulso', curso: '', contratos, robotica, grupo: '', subgrupo: '', situacao: 'atual',
        disponibilidade: slots, demo: true });
    });

    return {
      versao: 1,
      config: {
        metas: { curso: 2, reforco: 3, leitura: 2, socio: 2, brinquedoteca: 3, robotica: 0 },
        limiteSubgrupo: R.LIMITE_SUBGRUPO_PADRAO,
        grupos: ['G1', 'G2'],
      },
      alunos,
      ofertas,
      alocacoes,
      rodizios: [
        { id: 'rod-seg-14-G1', slot: 'seg-14', grupo: 'G1', salas: ['brinquedoteca', 'reforco'], limite: 5 },
        { id: 'rod-seg-15-G1', slot: 'seg-15', grupo: 'G1', salas: ['reforco', 'brinquedoteca'], limite: 5 },
      ],
      pendencias: [],
      proximoId: 39,
    };
  }

  exportar.criarDemo = criarDemo;
})(typeof module !== 'undefined' && module.exports ? module.exports : (window.DadosDemo = {}));
