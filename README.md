# Ensalamento — Ensina Mais Turma da Mônica · Center Petrolina

Protótipo web interno para **ensalar** os alunos: cadastrar o aluno, marcar os cursos e os dias e horários em que ele fica no Center, e garantir que não haja choque de horário nem sala acima da capacidade. Inclui o intervalo (lanche e descanso na Brinquedoteca) e um **planner do dia** que mostra o que cada aluno faz em cada horário.

> **Versão de teste com dados fictícios.** Os alunos vêm de `js/dados-demo.js` e aparecem com o selo `fictício`. Não cadastre nomes reais antes de definirmos onde os dados ficam guardados e como o acesso será restrito à equipe (veja "Próximos passos").

## Como abrir

Não precisa instalar nada.

- Abra o arquivo `index.html` no navegador (Chrome, Edge ou Firefox), **ou**
- na pasta do projeto, rode `python3 -m http.server 8000` e acesse `http://localhost:8000`.

Os dados ficam salvos só no navegador em uso. Use **Exportar backup** para guardar uma cópia em arquivo e **Importar backup** para recuperá-la.

## Telas

**Planner do dia** (tela principal)
- Escolha o dia (segunda a sexta). Cada linha é um aluno daquele dia e cada coluna um horário (14h–15h a 17h–18h).
- Cada célula mostra a atividade e a sala, com cor por tipo: Aprofundamento, Alfabetização, Robótica/Programação, Reforço, Oficinas e Intervalo.
- **Sem atividade** (laranja tracejado) aparece quando o aluno está no Center e não tem onde ficar naquele horário.
- Clique no **nome** para ver os cursos do aluno (sala, dias, horas contratadas e no horário, intervalo) e a semana dele. Dá para copiar o resumo, baixar CSV ou imprimir.
- Clique em um **horário** para abrir o ensalamento do aluno já naquele horário.
- Rodapé: quantos alunos estão no Center em cada hora e a ocupação da Brinquedoteca.

**Salas**: para o dia escolhido, cada sala em colunas (Reforço 1º ao 5º e Reforço 6º ao 9º em salas separadas), com a turma, o contador (ex.: `5/5`) e os nomes.

**Semana**: visão geral das turmas e da lotação em todos os dias.

**Alunos**: lista com plano, cursos (`no horário / contratado`), dias no Center e pendências.

**Cursos e horários**: lugares por sala, horários em que cada curso é ofertado (marcar/desmarcar na grade) e situação do curso (definido ou a definir). Também mostra a tabela dos pacotes 2027.

## Ensalar um aluno

1. **Aluno**: nome, série, plano (pacote anual, semestral ou avulso), **aprofundamento do pacote** (Português, seg e ter, ou Matemática, qua e qui) e situação. Trocar o aprofundamento remonta o horário.
2. **Cursos contratados**: no pacote, vêm preenchidos com as horas por semana (dá para ajustar ou somar um curso avulso). Com o plano **Curso avulso (sem pacote)**, aparecem os cursos da série do aluno para marcar, por exemplo só Aprofundamento em Português ou só em Matemática.
3. **Dias e horários no Center**: marque os dias e a hora de chegada e saída. Se o aluno tem reforço, cada dia mostra as horas para você **marcar o reforço** (ex.: segunda e quarta, ou terça e quinta).
4. **Horário da semana**: clique em um horário e escolha a atividade. Só ficam liberadas as opções:
   - ofertadas naquele horário na Grade 2027;
   - da série do aluno;
   - sem choque com outra atividade do aluno;
   - com lugar na sala;
   - em sala que não esteja ocupada por outra turma.

   Opções bloqueadas mostram o motivo (ex.: "Reforço 1º ao 5º lotada (5/5)").

**Montar horário automaticamente** segue a prioridade do Center: primeiro o **aprofundamento** e os demais cursos com turma fixa. O **reforço não é automático**: enquanto não for marcado, as horas livres ficam livres para ele. Depois de marcar o reforço, a montagem encaixa as **oficinas** contratadas. Se sobrar hora livre, coloca um intervalo por dia na Brinquedoteca e completa o resto com **oficina de encaixe** (Leitura ou Socioemocional), para o aluno não ficar com hora vaga. O que não couber fica listado como pendência. Nada é gravado até você clicar em **Cadastrar aluno / Salvar ensalamento** e depois em **Salvar** na barra.

O cadastro e o **Salvar** ficam bloqueados enquanto houver choque, sala acima da capacidade, curso fora do horário ofertado ou da série do aluno.

## Situações de teste

No planner, a faixa amarela tem três botões:

1. **Ensalar aluno novo**: Laura, 2º ano, Pacote Anual 1º ao 3º (2 tardes), segunda e quarta. O horário é montado automaticamente (aprofundamento e reforço primeiro, oficina nas horas que sobram). Trocar o aprofundamento para Matemática leva o curso para quarta.
2. **Choque de horário**: Tiago, 6º ano, com Aprofundamento em Português e Reforço de Português no mesmo horário de segunda. O sistema acusa o choque e não deixa salvar; a saída é usar a turma de terça do Reforço.
3. **Sala lotada**: Beatriz, 3º ano, Reforço na terça às 16h. A sala do Reforço 1º ao 5º já está com 5/5 e a opção aparece bloqueada.

*Restaurar demonstração* recarrega os dados de exemplo no rascunho.

## Base usada (Grade 2027 e pacotes)

- Aprofundamento em Português: seg e ter, 14h–18h. Aprofundamento em Matemática: qua e qui. Ambos na sala de Apoio Escolar.
- Alfabetização: sexta, 14h–18h, em sala própria (sala de Alfabetização).
- Programação: sexta, 14h–18h, na sala de Apoio Escolar.
- O Apoio Escolar pode ter turmas de cursos diferentes no mesmo horário, dividindo os 10 lugares. As outras salas têm uma turma por horário.
- Robótica: ter e sex, 14h–18h.
- **Reforço 1º ao 5º** (sala própria, mesas redondas): horário livre de segunda a quinta, 14h–18h. A equipe marca as horas de cada aluno, que podem ser separadas (ex.: 14h–15h e 17h–18h).
- **Reforço 6º ao 9º** (outra sala, cadeiras): Português seg 14–16 ou ter 15–17; Matemática qua 14–16 ou qui 15–17; Ciências qui 14–17. A equipe marca as horas do aluno dentro desses horários. As matérias podem acontecer juntas na sala, dividindo os lugares.
- Oficinas (Passaporte da Leitura e Socioemocional): horário aberto de segunda a quinta, 14h–18h, usadas como encaixe nas horas livres do aluno.
- Pacotes: o aprofundamento pode ser de Português ou de Matemática.
- Lugares: 10 por sala; 5 no Reforço 1º ao 5º e 5 no Reforço 6º ao 9º. Tudo ajustável em "Cursos e horários".

## Testes das regras

```
node testes/regras.test.js
```

Cobre: demonstração sem erros, alunos com o mesmo nome, cursos da Eduarda, choque, sala lotada, horário ofertado/série/a definir, duas turmas na mesma sala, montagem automática e horas dos pacotes.

## Estrutura

```
index.html            página
css/escala.css        estilos (inclui impressão)
js/regras.js          regras: salas, cursos, pacotes, validação, montagem automática
js/dados-demo.js      alunos fictícios de demonstração
js/app.js             interface
testes/regras.test.js testes das regras (Node, sem dependências)
```

## Próximos passos (antes de usar nomes reais)

Os dados são de crianças, então a LGPD pede cuidado extra. Antes de sair do protótipo, precisamos combinar:

- **Onde guardar**: hoje fica só no navegador. Para a equipe compartilhar o mesmo ensalamento, será preciso um banco de dados com servidor (por exemplo, um serviço gerenciado com login).
- **Quem acessa**: login individual para cada pessoa da equipe, sem link público, e registro de quem alterou o quê.
- **Quais dados**: só o necessário para o ensalamento (nome, série, plano, cursos, dias e horários). Sem documentos, endereço ou dados de saúde.
- **Cópias e retenção**: backup automático e regra para apagar dados de alunos que saíram.
