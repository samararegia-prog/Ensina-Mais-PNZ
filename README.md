# Escala de Alunos — Ensina Mais Center Petrolina

Protótipo web interno para montar e conferir a escala semanal dos alunos: todas as salas, todos os horários da tarde e os nomes dos alunos em cada sala, em uma única tela.

> **Versão de teste com dados fictícios.** Todos os nomes e horários vêm de `js/dados-demo.js` e aparecem com o selo `demo`. Não cadastre nomes reais antes de definirmos onde os dados ficam guardados e como o acesso será restrito à equipe (veja “Próximos passos”).

## Como abrir

Não precisa instalar nada.

- Abra o arquivo `index.html` no navegador (Chrome, Edge ou Firefox), **ou**
- na pasta do projeto, rode `python3 -m http.server 8000` e acesse `http://localhost:8000`.

Os dados ficam salvos só no navegador em que você está usando (armazenamento local). Use **Exportar backup** para guardar uma cópia em arquivo e **Importar backup** para recuperá-la.

## O que já funciona

**Grade (tela principal)**
- Segunda a sexta, blocos de 14h–15h, 15h–16h, 16h–17h e 17h–18h. O pacote ocupa seg a qui, 14h às 17h; o bloco das 17h e a sexta aparecem para acompanhar os avulsos.
- Horários nas linhas, salas nas colunas (Apoio Escolar, Reforço Escolar, Oficinas, Brinquedoteca, Robótica) e uma coluna com os alunos do pacote **sem alocação**.
- Cada célula mostra a atividade, o responsável, os nomes e o contador (ex.: `7/10`). Cores: com vaga, lotada, com pendência, erro, atividade a definir e sala fechada.
- Clique no nome do aluno para ver a rotina de segunda a sexta, com o quanto ele já tem de cada atividade em relação às metas.
- **Imprimir grade do dia** em uma página A4 horizontal, com nomes completos. A rotina individual pode ser impressa, baixada em planilha (CSV) ou copiada em texto.

**Edição manual** (botão *Editar grade*)
- Selecione um ou vários nomes (ou *Selecionar todos* de uma célula) e use *Mover para cá* no destino, ou arraste.
- *Trocar os dois de lugar* com dois alunos selecionados; *Tirar da sala*; *+ Aluno* para colocar alguém em uma sala.
- Tudo vai para um **rascunho**. O botão **Salvar** fica bloqueado enquanto houver:
  - aluno em duas salas no mesmo horário;
  - sala acima da capacidade;
  - sala fechada ou atividade não definida com alunos;
  - curso/atividade incompatível (ex.: aluno de Apoio de Matemática no Apoio de Português; avulso fora do que contratou; Robótica não contratada);
  - mais alunos de um grupo do que o limite do rodízio.
- Avisos que não bloqueiam: responsável escalado em duas salas ao mesmo tempo, avulso fora da disponibilidade, aluno do pacote fora do horário do pacote.

**Rodízio do grupo**
- Divide um grupo (até 10) em dois subgrupos (A e B) em duas salas, com limite de 5 de cada grupo por sala, respeitando as vagas reais. Opção de trocar as salas no horário seguinte.
- Quem não cabe fica **pendente**, com sugestão de outra sala com vaga no mesmo horário (botão para encaixar) ou da mesma atividade em outro horário.
- Mostra a prévia antes de aplicar.

**Sugerir encaixes**
- Preenche só os horários livres do pacote, sem mexer em quem já está alocado.
- Respeita curso contratado, capacidade e limites de rodízio; prioriza alunos que já frequentam o Center e as atividades em que o aluno está mais abaixo da meta.
- Mostra a proposta, as pendências e, quando não cabe todo mundo, **em qual horário falta vaga e quais salas estão lotadas** — antes de você aplicar.

**Cadastros**
- *Alunos*: nome, série ou faixa etária, pacote ou avulso, curso principal (Apoio de Português, Apoio de Matemática ou Alfabetização), atividades contratadas (avulso), Robótica, grupo/subgrupo, situação (já frequenta / novo) e disponibilidade. Cada aluno recebe um identificador interno (`#001`, `#002`…), que diferencia alunos com o mesmo nome.
- *Salas e atividades*: para cada sala e horário, situação (aberta, fechada, a definir), atividade, capacidade, responsável e selo de demonstração.
- *Metas*: horas semanais de curso principal (padrão 2h), Reforço, Passaporte da Leitura, Socioemocional e Brinquedoteca; limite por subgrupo; tabela com quanto cada aluno já tem.

## Situações de teste

Na grade, a faixa amarela “Situações de teste” tem três botões:

1. **Rodízio 5 + 5 válido** (segunda): G1-A na Brinquedoteca e G1-B no Reforço às 14h, troca às 15h e o grupo inteiro no Apoio (Português) às 16h.
2. **Aluno em duas salas** (terça, 14h): coloca a aluna #001 no Reforço enquanto ela já está nas Oficinas. As células ficam vermelhas e o salvamento é bloqueado.
3. **Reforço com 7 avulsos** (quarta, 14h): rodízio Brinquedoteca + Reforço para o G2. Cabem 5 na Brinquedoteca e só 3 no Reforço; 2 ficam pendentes com sugestão.

*Restaurar demonstração* recarrega os dados de exemplo no rascunho.

## Grade de exemplo

A grade semanal de exemplo está em `js/dados-demo.js` (tabela `GRADE`). Horários sem atividade definida aparecem como **Atividade a definir** e ficam pendentes até serem cadastrados. Quando a grade atual do Center estiver disponível, ela substitui essa tabela, mantendo como “a definir” o que ainda não tiver atividade.

## Testes das regras

```
node testes/regras.test.js
```

Cobre as três situações acima, o limite do rodízio, o bloqueio de curso fora do horário cadastrado e a sugestão de encaixes.

## Estrutura

```
index.html            página
css/escala.css        estilos (inclui impressão)
js/regras.js          regras: capacidade, compatibilidade, validação, rodízio, sugestão
js/dados-demo.js      dados fictícios de demonstração
js/app.js             interface
testes/regras.test.js testes das regras (Node, sem dependências)
```

## Próximos passos (antes de usar nomes reais)

Os dados são de crianças, então a LGPD pede cuidado extra. Antes de sair do protótipo, precisamos combinar:

- **Onde guardar**: hoje fica só no navegador. Para a equipe compartilhar a mesma escala, será preciso um banco de dados com servidor (por exemplo, um serviço gerenciado com login).
- **Quem acessa**: login individual para cada pessoa da equipe, sem link público, e registro de quem alterou o quê.
- **Quais dados**: guardar só o necessário para a escala (nome, série, modalidade, curso, disponibilidade). Sem documentos, endereço ou dados de saúde.
- **Cópias e retenção**: backup automático e regra para apagar dados de alunos que saíram.
