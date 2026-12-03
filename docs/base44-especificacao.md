# Ensalamento Ensina Mais (Center Petrolina): especificação para o Base44

Texto para colar no Base44 (ou para o Claude usar quando o conector Base44 estiver liberado).
Base: o protótipo deste repositório (`index.html`, regras em `js/regras.js`).

## O que o aplicativo faz

Sistema interno para ensalar os alunos do Center: cadastrar o aluno, os cursos que ele faz e os dias e horários em que fica no Center, sem choque de horário e sem passar da capacidade das salas. Mostra o planner do dia (o que cada aluno faz em cada horário) e permite imprimir.

## Quem usa (perfis)

| Perfil | Pode |
|---|---|
| **Administradora** (coordenação) | Tudo. É a única que altera a **configuração**: salas, lugares, cursos, horários de oferta, pacotes. Convida e remove usuários. |
| **Secretaria** | Cadastrar, editar e excluir alunos; ensalar (marcar cursos, dias, horários, reforço); ver planner, salas, semana; imprimir. **Vê** a configuração, mas não altera. |

Login obrigatório para os dois. Sem acesso público. Registrar quem criou/alterou cada aluno e quando.

## Dados (tabelas)

**Sala**: nome, descrição, lugares por horário, aceita turmas juntas (sim/não).

| Sala | Lugares | Turmas juntas |
|---|---|---|
| Apoio Escolar (Aprofundamento Port./Mat. e Programação) | 10 | sim (dividem os lugares) |
| Alfabetização | 10 | não |
| Reforço 1º ao 5º (mesas redondas) | 5 | não |
| Reforço 6º ao 9º (cadeiras) | 5 | sim |
| Oficinas (Leitura e Socioemocional) | 10 | não |
| Robótica | 10 | não |
| Brinquedoteca (intervalo: lanche, descanso, espera dos pais) | 10 | não |

**Curso**: nome, sala, séries atendidas, horas/semana padrão, horários em que é ofertado (dia + hora), situação (definido / a definir), como é encaixado (automático, marcado pela equipe, encaixe).

| Curso | Sala | Séries | Quando |
|---|---|---|---|
| Aprofundamento em Português | Apoio | 1º–9º | seg e ter, 14h–18h |
| Aprofundamento em Matemática | Apoio | 1º–9º | qua e qui, 14h–18h |
| Alfabetização | Alfabetização | Ed. Infantil–2º | sex, 14h–18h |
| Programação | Apoio | 1º–9º | sex, 14h–18h |
| Robótica | Robótica | Ed. Infantil–9º | ter e sex, 14h–18h |
| Reforço 1º ao 5º | Reforço 1º–5º | Ed. Infantil–5º | seg a qui, 14h–18h · **horas marcadas pela equipe** (podem ser separadas) |
| Reforço 6º–9º Português | Reforço 6º–9º | 6º–9º | seg 14h–16h ou ter 15h–17h · **marcado pela equipe** |
| Reforço 6º–9º Matemática | Reforço 6º–9º | 6º–9º | qua 14h–16h ou qui 15h–17h · **marcado pela equipe** |
| Reforço 6º–9º Ciências | Reforço 6º–9º | 6º–9º | qui 14h–17h · **marcado pela equipe** |
| Passaporte da Leitura | Oficinas | todas | seg a qui, 14h–18h · **encaixe** nas horas livres |
| Oficina Socioemocional | Oficinas | todas | seg a qui, 14h–18h · **encaixe** nas horas livres |
| Intervalo (lanche e descanso) | Brinquedoteca | todas | seg a sex, 14h–18h |

**Pacote**: nome, faixa de série, tardes por semana, itens com horas/semana. O aprofundamento do pacote é **Português ou Matemática**, escolhido por aluno. Tabela completa dos pacotes 2027 em `js/regras.js` (constante `PLANOS`). Existe também o plano **Curso avulso (sem pacote)**: a secretaria marca só os cursos comprados.

**Aluno**: número interno (#001…), nome, série, plano, aprofundamento escolhido, situação (novo / já frequenta), observações. Sem documentos, endereço ou dados de saúde.

**Contrato do aluno**: aluno, curso (ou "Oficinas"), horas por semana.

**Presença**: aluno, dia da semana, hora que chega, hora que sai (14h a 18h).

**Alocação**: aluno, dia, hora (blocos de 1h: 14h, 15h, 16h, 17h), curso. A sala vem do curso.

## Regras (bloqueiam salvar)

1. Aluno não pode ter duas atividades no mesmo horário (**choque**).
2. Curso só nos horários em que é ofertado e nas séries que atende.
3. Só nos dias e horas em que o aluno está no Center.
4. Sala não pode passar dos lugares (somando as turmas, quando a sala aceita turmas juntas).
5. Sala que não aceita turmas juntas: uma turma por horário.
6. Curso "a definir" não entra no horário.

Avisos (não bloqueiam): pacote com número de tardes diferente do marcado; curso fora do contrato.

## Telas

1. **Planner do dia** (inicial): escolhe o dia; linhas = alunos do dia, colunas = 14h–15h…17h–18h; cada célula mostra curso e sala com cor por tipo; "Sem atividade" em destaque. Clique no nome abre a ficha; clique no horário abre o ensalamento. Botão **Imprimir planner do dia** (A4 deitado).
2. **Salas do dia**: colunas = salas, linhas = horários; turma, contador (ex.: 5/5) e nomes. Cores: com vaga, lotada, erro.
3. **Semana**: resumo das turmas e lotação de seg a sex.
4. **Alunos**: lista com busca e filtro por série; plano, cursos (horas no horário / contratadas), dias, pendências.
5. **Ficha do aluno**: cursos com sala, dias e horas; semana do aluno; copiar resumo; imprimir.
6. **Ensalamento do aluno** (cadastro/edição), em 4 passos:
   1. Dados: nome, série, plano (curso avulso primeiro; depois pacotes anuais e semestrais da série), aprofundamento Português/Matemática, situação.
   2. Cursos: pacote preenche; avulso mostra os cursos da série para marcar; ajustar horas.
   3. Dias e horários no Center; em cada dia, **botões de hora para marcar o reforço** de cada curso de reforço contratado (no 6º–9º só os horários fixos da matéria).
   4. Grade da semana: clicar no horário e escolher a atividade; opções bloqueadas mostram o motivo (choque, lotada, fora da oferta).
   Botão **Montar horário automaticamente**: aprofundamento e cursos de turma fixa primeiro; **não marca reforço** (deixa as horas livres até a equipe marcar); depois do reforço, completa com oficinas e no máximo um intervalo por dia.
7. **Configuração** (só administradora): salas e lugares, cursos e horários de oferta (grade seg–sex × 14h–18h para marcar), pacotes.

## LGPD

Dados de crianças: guardar só nome, série, plano, cursos, dias e horários. Acesso só com login da equipe, sem link público. Histórico de alterações. Definir quando apagar alunos que saíram.
