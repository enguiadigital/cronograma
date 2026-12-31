# Cronograma

Aplicação web para montar cronogramas semanais: vários **profissionais**, cada um com o seu **cronograma** (a grade
semanal dele, com os próprios dias e período; na interface, a pessoa é "profissional" e a grade, "cronograma"; no código e nas
rotas continua `schedule`), e **categorias** compartilhadas por todos. O tema de cores é um só para o app todo. A grade é semanal, em blocos de
30 minutos (por padrão de segunda a sábado, das 08:00 às 21:00; configurável por cronograma), com criação,
movimentação e redimensionamento de atividades por clique e arraste.

**Landing page:** é a página inicial (`/`), com o header fixo minimalista (o logo e, à direita, "Entrar" em texto e um
botão em pílula: "Começar" ou, com login, "Abrir o app"). A copy é voltada para escolas (a recepção que marca
reposições, aulas extras e reforço com os professores pelo WhatsApp), sempre nas cores padrão do app (`.landing-theme`
no index.css: não segue o tema escolhido no app). O visual (`src/pages/landing.tsx`): fundo branco com muito respiro,
títulos enormes e curtos com uma palavra em itálico com serifa, botões em pílula pretos e, em cada bloco, "um título,
uma frase, uma interface de verdade" (cards do app em HTML) dentro de painéis cinza bem arredondados. De cima para
baixo: o hero (a pílula "Novo", que leva ao link do professor, o título, o texto e os botões); a faixa dos tipos de aula
rolando sem parar (para com "reduzir movimento"); a prévia interativa do app num painel cinza (a barra lateral com o
logo, Agenda, Professores e a engrenagem; começa na agenda da semana de hoje, com horários livres e agendados de três
professores de exemplo, o + do novo agendamento e o botão dos filtros, que abre o painel ao lado e filtra a lista; o
ícone Professores abre a grade do primeiro, com as bolinhas dentro do card, as abas dos cenários e o "Mais
detalhes"); os três passos ("Uma vez": a grade da semana em miniatura; "Na hora": o card "Novo agendamento", em que
Agendar mostra o comprovante e Desfazer volta; "Todo dia": os links dos professores e o celular com o link aberto); a
pergunta do WhatsApp; os recursos (6, sem cards); as perguntas frequentes (3, uma aberta por vez) e a chamada final.
"Criar a agenda da minha escola" abre, por cima da landing (`/?new=schedule`), o modal
"Novo profissional" (Cancelar volta para onde estava). Sem nenhum cronograma (primeiro acesso, ou todos excluídos), o app abre
na agenda, com o aviso "Nenhum profissional ainda" e o botão **Novo profissional**.

**Stack:** React 19 + TypeScript + Vite, Tailwind CSS v4, Base UI (`@base-ui/react`: Combobox, Dialog, Menu, Popover, Tooltip), Motion (animação ao reordenar as
categorias), TanStack Router (rotas), Vitest. O arraste usa pointer events
próprios (sem biblioteca), o que funciona com mouse, caneta e toque.

## Como rodar

Requer Node.js 20 ou superior.

```bash
npm install
npm run dev        # servidor de desenvolvimento em http://localhost:5173
```

Outros comandos:

```bash
npm test           # testes unitários (uma execução)
npm run test:watch # testes em modo observação
npm run build      # checagem de tipos + build de produção em dist/ (com 404.html = index.html, para o GitHub Pages)
npm run preview    # serve o build de produção
npm run lint       # oxlint
```

No primeiro acesso não há nenhum cronograma nem categoria: o app abre na agenda, com o botão **Novo profissional** (nome
e grade); as categorias são criadas depois, no campo Categoria da atividade.
Para recomeçar do zero, limpe o localStorage do site.
Os dados ficam na chave `cronograma:data`.

## Rotas

Feitas com o TanStack Router (`src/router.tsx`, histórico do navegador). O `App` é o layout raiz e escolhe a tela pela
rota (`src/hooks/use-app-route.ts`); as rotas só dão a URL e os parâmetros.

| URL | Tela |
| --- | --- |
| `/` | Landing (página inicial), sempre; o header tem "Abrir o app" (vai para a agenda) e os atalhos de teclado ficam desligados |
| `/agenda` | Agenda |
| `/?login=true` | Modal **Entrar**, na tela toda e por cima da landing, no visual do "Novo profissional" (o logo, "Entrar" e "Entrar com o Google"; Esc ou × fecham). Sem login, as telas do app vêm para cá, com `&redirect=` (a tela pedida, aberta ao entrar); com login ou sem o Firebase, vai direto para ela (sem `redirect`, a agenda) |
| `/schedules` | "Profissionais": a lista (com o ⋯ de cada um, o ícone de organizar — setas; ✓ conclui — e "Novo profissional"), no celular e no desktop |
| `/schedules/new` | Link antigo: vai para `/schedules?new=schedule` |
| `/schedules/:id` | Grade do cronograma; `?scenario=<id>` abre um cenário que não é o principal (trocar de cenário não cria entrada no histórico; links antigos com `?version=` continuam abrindo) |
| `/s/:shareId` | Cronograma compartilhado por link: os agendamentos (a agenda), só para ver e sem login (fora do app) |
| `/s/:shareId/schedule` | A grade do cronograma compartilhado (cenário principal), só para ver |
| `/settings` | A página Configurações (só as categorias) |
| `?new=schedule` | Em qualquer tela: o modal "Novo profissional" (na tela toda), por cima dela. Abrir cria uma entrada no histórico (o "voltar" fecha); fechar volta para onde estava (aberto por um link, só tira o parâmetro); criar abre o cronograma do novo profissional |

Endereço desconhecido (inclusive o antigo `/landing`) volta para `/`; cronograma que não existe (excluído) leva a outro
(no celular, à lista); no desktop sem nenhum, `/schedules/:id` vai para a lista. Em
produção o app fica em `/cronograma/` (`basepath` do router = `base` do Vite). Como o GitHub Pages não tem fallback de
SPA, o build copia o `index.html` para `404.html`: um link direto (ex.: `/cronograma/schedules/<id>`) abre o app na rota certa.

## Como usar

| Ação | Como |
| --- | --- |
| Criar atividade | Clique numa célula vazia e arraste na vertical (arrastando também na horizontal, a mesma faixa de horário é escolhida em vários dias seguidos: uma atividade em cada); ao soltar, um bloco provisório marca o lugar e um popover ao lado dele pede a categoria e a descrição. Um clique simples cria uma atividade de 30 min. |
| Mover | Arraste a atividade para outro horário ou outro dia. Com várias selecionadas, arrastar uma delas move todas juntas (o mesmo deslocamento de dia e de horário, limitado para o grupo caber no período e nos dias da grade); com Alt, copia todas. |
| Redimensionar | Puxe a borda superior ou inferior da atividade (de 30 em 30 min, mantendo os minutos quebrados de um horário livre). |
| Selecionar | Clique na atividade: ela fica em foco, com as alças de esticar o horário (em cima e embaixo) à mostra e o botão ✎. |
| Editar | Clique de novo na atividade em foco, botão ✎ ou Enter com ela em foco: abre um popover ao lado dela, que também permite trocar dia e horário (campos de hora livres: qualquer horário digitado, com sugestões de 15 em 15 min). Clique fora, na própria atividade ou Esc fecha sem salvar. |
| Excluir | Ícone de lixeira no popover, ou tecla Delete/Backspace com a(s) atividade(s) selecionada(s) (com ou sem o popover aberto; dentro de campos de texto as teclas apagam o texto normalmente). |
| Selecionar dias | Clique no cabeçalho do dia (ex.: "Segunda"): a coluna fica em foco e todas as atividades dela são selecionadas. Ctrl+clique em outros cabeçalhos acumula dias em foco (Ctrl+clique num dia já em foco o tira); Ctrl+clique em atividades mantém o foco. Clicar de novo no único dia em foco desfaz. Sem o mouse na grade, o Ctrl+V cola nos dias em foco mantendo os horários; atividades copiadas de um único dia são coladas em cada dia em foco (ex.: clique em "Segunda", Ctrl+C, clique em "Quinta", Ctrl+clique em "Sábado", Ctrl+V). |
| Selecionar tudo | Clique no canto do cabeçalho, antes de "Segunda": todos os dias ficam em foco e todas as atividades do cenário aberto são selecionadas. Clicar de novo desfaz. |
| Navegar pelo teclado | Setas: ↑/↓ vão para a atividade anterior/seguinte no mesmo dia; ←/→ para o dia ao lado (pulando dias sem atividades), na atividade do mesmo horário. Sem nada selecionado, começa pela primeira. Shift + seta soma à seleção; Enter edita a atividade em foco. Criando uma atividade (popover de criação aberto ou área marcada pelo botão direito), as setas movem a área: ↑/↓ de 30 em 30 min, ←/→ para o dia ao lado; Shift + ↑/↓ muda o fim. (Desktop; fora de campos de texto.) |
| Selecionar várias | Ctrl+clique (Cmd+clique no Mac) ou Shift+clique adiciona ou tira uma atividade da seleção, sem abrir o popover; Ctrl/Cmd ou Shift + arrastar em qualquer ponto da grade (inclusive começando em cima de uma atividade) seleciona por área. Para arrastar uma cópia de uma atividade, use Alt (⌥ no Mac). Em todos os atalhos de seleção (inclusive nos cabeçalhos dos dias), Shift funciona como o Ctrl. Delete, Ctrl+C e Ctrl+V valem para todas as selecionadas. Esc, ou **Remover seleção** no menu do botão direito, limpa a seleção. |
| Editar várias | Com várias selecionadas, o botão direito numa delas mostra **Editar N atividades**: muda de uma vez a categoria e/ou a descrição de todas (o que elas têm em comum já vem preenchido; o que é diferente aparece como "Várias…" e, se ficar assim, cada uma mantém o seu). Dia e horário não mudam. Um Ctrl+Z desfaz. |
| Trocar de lugar | Com duas ou mais atividades selecionadas, cada uma mostra uma bolinha no meio. Arraste a bolinha de uma até outra selecionada (uma cópia do bloco acompanha o ponteiro; a de destino encolhe um pouco) e solte: as duas trocam de lugar, cada uma com a própria duração. No mesmo dia, a que vinha depois passa a começar no início da primeira e a primeira termina onde a segunda terminava (sem sobrepor); em dias diferentes, cada uma vai para o dia e o início da outra. Se ficar fora da grade, avisa; se cobrir outras atividades, pergunta antes. Soltar fora ou Esc cancela; Ctrl+Z desfaz. |
| Copiar / colar | Ctrl+C copia a atividade selecionada, as várias selecionadas ou a aberta no popover. Ctrl+V cola as cópias (mesma categoria, descrição e duração) mantendo as distâncias de dias e horários entre elas: o canto superior esquerdo do grupo vai para a célula sob o mouse. Sem o mouse na grade, cola na coluna em foco (se houver, mantendo os horários) ou logo depois das originais, nos mesmos dias. Dá para colar em outro cronograma. No Mac, Cmd. |
| Desfazer / refazer | Ctrl+Z / Ctrl+Y (ou Ctrl+Shift+Z). No Mac, Cmd. |
| Cancelar um arraste | Esc. |

Durante o arraste aparece uma prévia tracejada da posição final. Se ela conflitar com outra atividade, fica vermelha.

**Conflitos:** criar, mover, esticar, copiar (Alt + arrastar), colar ou salvar no popover por cima de atividades já
criadas não é impedido: um diálogo lista as atividades afetadas e pergunta se aplica
mesmo assim. Aplicando, a nova ocupa o horário e as existentes são ajustadas conforme a sobreposição: **excluídas** (se a
nova as cobre por inteiro), **divididas** em duas (se a nova fica no meio delas) ou **encurtadas** (se a sobreposição é só
numa das pontas). Tudo num passo de desfazer. No popover, o conflito aparece como aviso (amarelo, ex.: "Conflito com 2 atividades"), sem bloquear o Salvar.
Colar sem um destino (sem o mouse na grade nem dias em foco) continua procurando um horário livre.

**Regras:** as atividades ficam dentro do período configurado (padrão 08:00–21:00) e dos dias habilitados, sempre dentro de um único dia, em qualquer horário (criar e arrastar
na grade encaixa de 30 em 30 minutos; no popover, o início e o fim são livres, ex.: 10:10–11:25, e o bloco fica
proporcional na grade),
e não ficam sobrepostas no mesmo dia do mesmo cronograma (ver Conflitos acima; atividades que só se encostam, como
08:00–09:00 e 09:00–10:00, são permitidas).

**Layout:** à esquerda, uma barra lateral só com ícones: o logo (abre a agenda) e os ícones **Agenda**, **Profissionais** (abre sempre o cronograma do primeiro profissional; sem nenhum, a lista vazia) e, logo depois, no mesmo estilo, o ícone de etiquetas de **Configurações** (as categorias), com a seção aberta marcada (fundo branco; Profissionais também na grade de um deles). Os profissionais se abrem
pelo ícone **Profissionais** (o primeiro) ou pela lista (no celular); aberto um deles, a tela do cronograma mostra, dentro do card da grade e à esquerda dela (separada por uma linha, sem rolar junto, na altura toda do card; as abas dos cenários ficam embaixo só da grade), uma coluna de
bolinhas, uma por profissional, como acesso rápido para trocar (com as iniciais; o nome aparece no tooltip; a do aberto
fica marcada; clique para trocar; clique de novo na do cronograma aberto, ou clique com o botão
direito em qualquer uma, para abrir o menu de ações dele: Editar, Duplicar, Imprimir e Excluir;
no hover, a bolinha do cronograma aberto mostra ⋯). Arrastar uma bolinha muda a ordem. A grade fica num card, com 12px de espaço na direita e embaixo (cantos arredondados,
sombra bem sutil, sem bordas), sem linhas separando a barra
lateral. O painel de horas fica num card igual, ao lado da grade (no celular, abaixo dela). Acima da grade ficam o nome do
cronograma e, à direita, o botão **Mais detalhes** (ícone de informação; liga/desliga o painel; fica ativo, com fundo branco e o ícone na cor do tema, enquanto ele está aberto).
No topo da barra lateral fica o logo, que abre a **agenda**; depois dos profissionais, o ícone de **etiquetas**, que abre a página **Configurações** (`/settings`; o ícone fica marcado): um card na altura toda só com as **Categorias** (salvas na hora). No fim da barra lateral fica a **conta**: a foto (ou a inicial; 32px, numa área de clique de 36px) abre um menu com o nome e o e-mail, **Tema** (submenu com as cores, ✓ no atual, aplicado na hora) e **Sair da conta** (sem login, **Entrar com o Google**).
No celular, a página principal é a **agenda**, e uma barra de abas embaixo da tela (largura toda, ícone e nome) troca entre **Agenda**,
**Profissionais** (a lista; tocar num profissional abre a página dele, sem a barra, com ‹ para voltar) e **Configurações** (a
mesma página do desktop, só com as categorias, e a conta — o mesmo menu, com o tema e sair — à direita do título; as
categorias são salvas na hora). O logo fica à esquerda do título de cada aba. Ao trocar de profissional ou de cenário, as atividades da grade entram com a mesma animação curta da
prévia da landing.

- **Novo profissional:** a bolinha tracejada com + embaixo das bolinhas da tela do cronograma ou "Novo profissional" na lista dos profissionais (e no aviso da agenda e da grade sem nenhum) abre o modal
  **Novo profissional**, na tela toda e por cima da tela atual (`?new=schedule`), com o nome e a grade (dias e período, começando na padrão). **Adicionar profissional** cria e abre a página dele (um Ctrl+Z desfaz); Esc, × ou Cancelar fecham
  sem criar. Excluir o último profissional é permitido (o Ctrl+Z desfaz). O cronograma aberto é lembrado. **Duplicar** copia também a grade.
- **Editar profissional** (menu do profissional → Editar): um modal com o nome e a grade. A grade escolhe os dias da semana exibidos (de segunda a domingo) e o período
  (início e fim, de 00:00 a 24:00, de 30 em 30 minutos: digitado, arredonda para a meia hora mais próxima) só daquele cronograma. Fica em rascunho até **Salvar** (um Ctrl+Z desfaz).
  Se alguma atividade dele ficar fora dos novos dias ou do novo período, o app avisa quantas são e as exclui ao salvar.
  Ao colar atividades em outro cronograma, vale a grade do cronograma de destino.
- **Tema** (menu da conta, no fim da barra lateral → Tema; no celular, o da aba Configurações, à direita do título): os temas são "Padrão" (fundo cinza claro, `neutral-100`, e destaques escuros) e as
  famílias de cor do Tailwind, cada uma com a bolinha no tom 700 e ✓ na atual. A escolha vale na hora para o app todo (todos os
  cronogramas) e é lembrada (preferência `cronograma:theme`, fora dos dados e do desfazer). A página toda segue o tema, na escala do Tailwind: ícone e destaques no tom 700, fundo no 50,
  bordas no 200 (linhas suaves no 100 e as das horas cheias no 300) e textos no 950 com opacidade (títulos 100%, rótulos 80%,
  secundários 60%, ícones e placeholders 45%). A grade, os menus suspensos, os popovers e os modais continuam com fundo branco
  (classe `theme-neutral`). Os temas ficam em `index.css` (`[data-theme]`). Na impressão o fundo fica branco.
- **Renomear cronograma:** um clique no nome acima da grade (vira um campo, como na aba do cenário, mas sem o ✓: Enter ou sair
  salvam, Esc cancela; um Ctrl+Z desfaz) ou menu do cronograma → Editar.
- **Mais detalhes** (ícone de informação à direita do nome): abre e fecha à direita o painel (no celular, um drawer que sobe de
  baixo), com o cabeçalho **Detalhes**: o total de horas e de atividades da semana, e, em abas, as horas **por categoria** ou, **por dia**, quantas
  atividades e quantas horas (barra nas cores das categorias, proporcional ao dia mais cheio), do cenário
  aberto na grade. A preferência de deixar aberto é lembrada.
- **Cenários:** cada cronograma tem um ou mais cenários, todos na mesma grade (dias e período), cada um com as suas
  atividades. O **principal** (marcado com uma estrela) é o único usado na agenda e na contagem da lista do celular; os outros
  servem para planejar mudanças sem afetar a agenda.
  No rodapé da grade, os cenários aparecem como **abas** (como as de uma planilha):
  o aberto fica destacado, o principal tem a estrela, clicar num o abre (dois cliques renomeiam) e o **+** cria um novo cenário
  ("Cenário N", cópia do aberto, que abre na grade sem virar o principal). A setinha de cada aba (ou o botão direito nela) abre o menu: **Usar na agenda**
  (vira o principal), **Renomear** (o nome vira um campo na aba: Enter ou sair salva, Esc cancela) e **Excluir** (com confirmação, junto com as
  atividades dele; o principal não pode ser excluído, escolha outro antes). O cenário aberto fica na URL (`?scenario=`); sem ele, abre o
  principal.
  Conflitos e colar valem dentro do cenário aberto. Duplicar o cronograma copia todos os cenários; mudar a grade vale
  para todos. Dados de antes dos cenários ganham um só, "Cenário 1", como principal; os nomes padrão antigos ("Versão N")
  viram "Cenário N". Nos dados, os campos são `scenarios`, `mainScenarioId` e `scenarioId`; dados salvos com os nomes
  antigos (`versions`, `mainVersionId`, `versionId`) continuam carregando.
- **Excluir** (menu do cronograma): exclui o cronograma e as atividades dele, após confirmação (um Ctrl+Z desfaz).
- **Agenda** (caderno de agendamento; o logo no topo da barra lateral; no celular, a aba **Agenda**,
  a página principal): uma visualização dos horários das atividades de todos os cronogramas, dia a dia, num
  intervalo de datas — por padrão, sempre **hoje**. No meio do header, no lugar do título, fica o **período** (o nome em
  negrito com a setinha; num dia só, também a data — "Hoje, 31 de dez."; fora de hoje, amanhã e ontem, o dia da semana
  ("Quarta-feira, 24 de dezembro") — e a lista e a grade ficam sem o cabeçalho do dia; sem profissionais ou configurando as categorias, "Agenda"); à direita, o **+** (novo
  agendamento). No link compartilhado, cujo título é o nome do profissional, o **Período** fica num painel aberto pelo
  botão **Filtros** (ao lado da agenda; em telas menores, um drawer). O **período** é um botão
  com o nome do atalho escolhido (ex.: "Hoje", o padrão) ou as datas ("22 de dez. a 24 de dez."),
  que abre um painel no estilo do app: à esquerda, os atalhos — **Hoje**, **Amanhã**, **Ontem**, **Esta semana**,
  **Próxima semana**, **Semana passada**, **Este mês**, **Próximo mês** (tocar num já aplica e fecha; o escolhido fica
  com ✓) —; ao lado, o calendário do [baseui-cn](https://www.baseui-cn.com/docs/components/date-picker) (dois meses; no
  celular, um, com os atalhos numa faixa em cima; semanas de segunda a domingo) para marcar início e fim, que só vale ao
  tocar em **Aplicar** (embaixo, as datas marcadas e **Cancelar**).
  Embaixo da agenda, a **situação** em abas, iguais às dos cenários embaixo da grade: **Todos**, **Livres** e **Agendados**; à direita, os ícones que filtram
  **Profissionais** e **Categorias** (cada um abre, acima dele, a lista para marcar; nenhuma marcada = todos; com algum
  marcado, o ícone fica destacado com um ponto e "Todos" desmarca) e um botão que alterna entre **lista** e **grade**
  (mostra o ícone da outra visualização).
  Em cada dia, os horários ficam em ordem de início e, no mesmo horário, na ordem dos cronogramas. O dia de hoje aparece com a etiqueta "Hoje"; dias
  sem horário não aparecem. Para voltar à grade de um cronograma, abra-o pela lista de **Profissionais**. As opções da agenda — situação, cronogramas,
  categorias, visualização e o painel dos filtros — também (`cronograma:agenda`), e voltam como estavam. O período não fica guardado: a agenda abre sempre em **Hoje**.
- **Categorias que aceitam agendamentos:** só as atividades das categorias que aceitam aparecem como horários livres
  (e só elas entram no filtro de Categoria). Enquanto nenhuma categoria tem essa escolha guardada, a agenda mostra só a
  pergunta **"Quais categorias podem receber agendamentos?"**, centralizada na área toda (sem filtros nem horários),
  com todas desmarcadas: tocar numa marca ou desmarca e **Salvar** (com pelo menos uma marcada) guarda a escolha e mostra a agenda (um Ctrl+Z desfaz). Enquanto a agenda mostra essa pergunta (ou falta profissional ou categoria), o + do novo agendamento não aparece. Sem nenhuma categoria, a agenda mostra no lugar **"Crie as categorias primeiro"**, com
  **Criar categorias** (abre Configurações › Categorias); criadas, vem a pergunta. Depois, muda-se pelo botão de calendário de cada
  categoria em Configurações › Categorias; se nenhuma aceitar mais (todas desmarcadas), a agenda volta a mostrar a
  mesma pergunta. Categorias novas aceitam.
- **Agendar** (na agenda): clique num horário livre ("Livre · categoria"; no computador, "Agendar" aparece no hover; no
  celular, o +) para abrir um popover no centro da tela (na horizontal), com o topo no topo da linha, que fica destacada (perto do fim
  da tela, ele sobe e termina no fim da linha) (no celular, um drawer que sobe de baixo; fecha com Esc, clique
  fora ou clicando de novo no horário) com os campos **Título**
  (obrigatório), duas linhas de texto — a data e o horário ("Quarta-feira, 23 de dezembro · 10:00–11:00") e o cronograma
  e a categoria ("Bianca · ● Reunião") — que, clicadas, viram os campos para mudar (data, início e fim; cronograma e
  categoria), **Descrição** e **Local**: **Presencial** (com o local, ex.: "Sala 2") ou **Online** (com o link da
  chamada, opcional) — clicar de novo na opção escolhida a desmarca. **Agendar** (ou Enter no título) salva. Cada horário
  numa data tem no máximo um agendamento; o horário agendado mostra o título, a descrição e o local (📍) ou o link (🎥) — sem
  local nem link, "Presencial" ou "Online" — sem a categoria —, e o cabeçalho do dia conta os agendados ("2 horários · 1 agendado"; no celular, "1/2"). No celular, cada linha junta a bolinha do cronograma com o
  horário e, embaixo dele, o nome do cronograma. Clique num horário
  agendado para editar ou excluir (lixeira no cabeçalho do popover). No computador, o botão direito num horário abre as
  opções dele: livre, **Agendar**; agendado, **Editar**, **Abrir link** (online, com o link preenchido) e **Excluir**.
  Tudo entra no desfazer.
- **Visualização** (Lista ou Grade, no painel dos filtros; a escolha fica salva): **Lista**, os horários dia
  a dia (como acima); **Grade**, os dias do período um embaixo do outro (os sem horário não aparecem), cada um com a
  linha do dia (nome e "Hoje" à esquerda e a contagem à direita, como na lista; fixa no topo enquanto rola os horários dele) e os horários à esquerda, como
  na grade do cronograma; uma coluna por cronograma (os do filtro), com a bolinha e o nome no cabeçalho fixo
  (agendamentos avulsos, sem cronograma, numa coluna "Sem profissional"). Abre rolada até hoje; com um dia só, as
  linhas esticam para ocupar a altura toda. Livre fica claro, com a cor da categoria na
  borda; agendado, na cor da categoria, com o título, o horário e o local. Clique e botão direito funcionam como na
  lista; os filtros de categoria e Todos/Livres/Agendados valem nas duas.
  **Mudanças no cronograma não afetam o que já foi agendado:** o agendamento guarda uma cópia do horário (data, início,
  fim, cronograma e categoria, com nome e cor). Mover, esticar ou excluir a atividade, trocar a categoria dela ou excluir
  a categoria ou o cronograma não muda nem apaga o agendamento (se o cronograma ou a categoria ainda existem, aparecem os
  nomes e a cor atuais; se foram excluídos, os de quando foi agendado). Um horário de atividade só aparece livre se não
  bater com um agendamento do mesmo cronograma naquela data (ex.: a reunião foi de 10:00 para 14:00 — o agendamento fica
  às 10:00 e 14:00 aparece livre).
- **Agendamento avulso** (fora dos horários do cronograma): o botão **Novo agendamento** (ícone de +, à
  direita do header da agenda, à esquerda dos filtros) abre o mesmo popover de quando se clica num horário (no centro
  da tela, logo abaixo do header; o botão fica marcado e clicar nele de novo, Cancelar ou Esc fecham; no celular, um
  drawer), com o mesmo formulário e mais campos: **data** (padrão: hoje; `DateField`, no visual dos outros campos: dá para digitar —
  "24/12/2026", "24/12", "2412", "hoje", "amanhã"… — ou escolher no calendário, o mesmo do período da agenda, que abre
  ao clicar e acompanha o que é digitado), **início**
  e **fim** (padrão: a próxima meia hora, por 1 hora), **profissional** e **categoria** (obrigatórios; na categoria, só as que aceitam agendamentos; já escolhidos se só houver
  um). **Início** e **fim** são campos de hora livres (`TimeField`, o mesmo campo de hora usado em todo o app, com o
  Autocomplete do Base UI): aceitam qualquer
  horário digitado ("9", "930", "9:30", "9h30", "10:07"…) e o texto filtra a lista de sugestões, de 15 em 15 minutos
  (abre ao clicar ou digitar; escolher, Enter ou sair do campo confirma; horário inválido, ou fim antes do início, volta
  ao anterior). Ele aparece na agenda como os outros. Mudar a data, o horário ou o cronograma de um agendamento feito num horário
  o torna avulso (o horário de antes volta a aparecer livre); mudar só a categoria, não. (Avulsos antigos, de antes de serem obrigatórios, podem não ter: sem cronograma, a coluna fica vazia; sem
  categoria, a barrinha fica cinza.) Com cronograma, ocupa o horário livre dele que
  cobrir; filtrar por cronograma ou categoria funciona como nos outros.
- **Filtrar a agenda:** na barra no topo da lista, todos os botões ficam à esquerda e no
  mesmo formato (redondos, com a escolha e ˅): depois do período, a **situação** — abre a lista **Todos**, **Livres** ou
  **Agendados** (com ✓ na escolhida; fora de "Todos", o botão fica destacado) — e os botões **Cronograma** e
  **Categoria**, que abrem cada um a sua lista para marcar (nenhum marcado = todos; vários marcados somam; com um marcado o botão mostra o nome, com vários
  quantos são; **Desmarcar todos** dentro da lista). Os filtros valem
  juntos (ex.: Elton + Reunião + Livres) e continuam ao trocar as datas. No celular, a
  barra rola na horizontal.

**Ferramentas:**

- **Escolher a categoria de uma atividade:** no popover, o campo "Categoria" é uma lista suspensa com busca (sem diferenciar
  maiúsculas nem acentos; ✓ na atual). Se nada for encontrado, "Criar categoria …" (ou Enter) cria na hora uma categoria com o
  texto buscado (com a próxima cor livre da paleta) e já a escolhe.
- **Gerenciar categorias** (Reunião, Intervalo/Almoço…): na página **Configurações** (pelo ícone de etiquetas da barra
  lateral; no celular, na aba **Configurações**; na agenda sem categorias, por **Criar categorias**). Tudo é salvo na
  hora, sem Salvar nem Cancelar (cada mudança é um passo de desfazer: Ctrl+Z). Crie pelo botão **Nova categoria** (embaixo
  da lista): abre uma linha nova no fim da lista, no mesmo alinhamento das outras, com a bolinha já na próxima cor
  livre (clique abre a paleta) e o nome em foco. Enter cria e abre outra linha nova logo abaixo (para criar várias
  seguidas); sair da linha com um nome também cria; Esc ou o × desistem; um nome que já existe não entra (aviso "Já
  existe"). A categoria só entra na lista com um nome. Sem nenhuma categoria, sugestões (Atendimento, Aula extra,
  Reposição, Reunião, Intervalo) criam com um toque. Cada linha tem a **alça** (⋮⋮, aparece no hover;
  arraste para reordenar ou, com ela em foco, ↑/↓; a ordem só é salva ao soltar), a **bolinha da cor** (abre a paleta
  com os tons 300 do Tailwind), o **nome** (parece texto e vira campo no hover/clique; salva com Enter ou ao sair, Esc
  desiste, em branco volta ao de antes), o interruptor de **agendamentos** (aceita
  agendamentos ou não; o nome aparece no tooltip) e a **lixeira**. A ordem é a usada na escolha da categoria e na legenda. Excluir uma categoria
  sem atividades é imediato (com o aviso "Ctrl+Z desfaz"); em uso, exclui também as atividades dela, depois de uma
  confirmação.
- **Duplicar** (menu do cronograma): cria um cronograma novo chamado "Nome (cópia)" com todas as atividades
  da atual e abre a cópia. Cópias repetidas viram "(cópia 2)", "(cópia 3)"…
- **Copiar um dia para outro:** clique no cabeçalho do dia, Ctrl+C, clique no(s) dia(s) de destino (Ctrl+clique para vários) e Ctrl+V.
- **Imprimir** (menu do cronograma): imprime o cronograma aberto numa página A4 deitada, com a legenda.
  Para gerar PDF, escolha "Salvar como PDF" no diálogo de impressão.

No celular a grade mostra um dia por vez, com abas para trocar de dia.

## Estrutura

Modelo de dados (`src/types.ts`). O localStorage guarda o `AppData`:

```ts
type Schedule = { id: string; name: string; grid: GridSettings } // cronograma, com a própria grade
type Category = { id: string; name: string; color: string }     // categoria
type Activity = {                                               // atividade
  id: string
  scheduleId: string
  categoryId: string
  day: 0 | 1 | 2 | 3 | 4 | 5 | 6   // 0 = segunda … 6 = domingo
  startMinutes: number             // minutos desde 00:00, ex.: 480 = 08:00
  endMinutes: number
  description?: string
}
type GridSettings = { days: DayIndex[]; startMinutes: number; endMinutes: number } // grade: dias e período
type Appointment = {                                            // agendamento (num horário da agenda ou avulso)
  id: string
  date: string                     // cópia do horário de quando foi agendado: data (AAAA-MM-DD),
  startMinutes: number             // início e fim,
  endMinutes: number
  scheduleId?: string              // cronograma (pode faltar só em avulsos antigos)
  scheduleName?: string
  categoryId?: string              // e categoria, com nome e cor (idem)
  categoryName?: string
  categoryColor?: string
  activityId?: string              // atividade de onde veio (só referência); sem ela, é avulso
  title: string
  description?: string
  mode?: 'presencial' | 'online'
  location?: string                // presencial: o local; online: o link
}
type AppData = {                                                // tudo o que é salvo
  schedules: Schedule[]; categories: Category[]; activities: Activity[]
  appointments: Appointment[]
}
```

```
src/
├── types.ts                    # Schedule, Category, Activity, GridSettings, Appointment, AppData
├── lib/                        # funções puras (testadas)
│   ├── time.ts                 # constantes da grade, snap de 30 min, conversão px ↔ minutos, formatação
│   ├── conflict.ts             # detecção de sobreposição e validação de atividades
│   ├── operations.ts           # alterações imutáveis (cronogramas, categorias, grade, colar, agenda, agendamentos…)
│   ├── dates.ts                # datas de calendário (AAAA-MM-DD): somar dias, dia da semana, formatação
│   ├── agenda.ts               # agenda: horários dia a dia num intervalo de datas (semana, mês), filtros
│   ├── settings-draft.ts       # regras dos rascunhos (categorias e grade)
│   ├── validation.ts           # valida os dados carregados (localStorage)
│   ├── color.ts                # contraste automático (texto preto ou branco)
│   ├── palette.ts              # cores das categorias (tons 300) e temas do app (famílias do Tailwind)
│   ├── sync.ts                 # AppData ↔ documentos do Firestore: o que gravar/apagar ao salvar, remontar ao ler
│   ├── share.ts                # cópia pública de um cronograma compartilhado: montar, ler (validar) e o link
│   └── *.test.ts
├── data/
│   ├── schedule-repository.ts  # camada de acesso a dados (localStorage) e preferências de interface
│   ├── firestore-repository.ts # repositório no Firestore (por usuário), com gravação adiada e só do que mudou
│   ├── firebase.ts             # configuração (variáveis VITE_FIREBASE_*) e início do Firebase, carregado sob demanda
│   ├── shares.ts               # cópias públicas no Firestore (shares/{id}): publicar, apagar e ler
│   ├── defaults.ts             # dados iniciais (vazios) e dados de exemplo (testes)
│   └── schedule-repository.test.ts
├── hooks/
│   ├── use-app-route.ts        # a rota ativa (tela, cronograma e cenário pedidos na URL)
│   ├── use-presence.ts         # mantém modais montados enquanto animam a saída
│   ├── use-schedule-store.ts   # estado + histórico de desfazer/refazer + persistência
│   ├── use-auth.ts             # login do Google: estado da conta, entrar e sair
│   ├── use-data-repository.ts  # onde ficam os dados: Firestore com login, localStorage sem
│   ├── use-share-publisher.ts  # mantém as cópias públicas iguais aos dados (e apaga as encerradas)
│   ├── use-grid-drag.ts        # criar / mover / redimensionar com pointer events
│   ├── use-keyboard-shortcuts.ts
│   └── use-appointment-form.tsx  # o formulário de agendamento (campos, salvar), usado pelo popover e pelo painel
├── components/
│   ├── date-field.tsx          # campo de data padrão (agendamento): digitável (DD/MM/AAAA, hoje, amanhã…) + calendário
│   ├── time-field.tsx          # campo de hora padrão (agendamento, atividade, período da grade): texto livre + sugestões
│   ├── period-picker.tsx       # período da agenda: atalhos + calendário (o DateRangePicker do baseui-cn)
│   ├── agenda-filters.tsx      # filtros do rodapé da agenda: popover com a lista de profissionais ou de categorias
│   ├── agenda-grid.tsx         # agenda em grade: os dias em linhas, os horários à esquerda e os cronogramas em colunas
│   ├── ui/                     # copiados do baseui-cn (date-picker e o que ele usa: button, field, input, popover, spinner);
│   │                           # o date-picker foi traduzido (pt-BR); cores ligadas às do app em index.css; `@/` = src/
│   ├── schedule-grid.tsx       # grade com cabeçalho e coluna de horários fixos
│   ├── activity-block.tsx      # atividade e prévia (ghost) de arraste
│   ├── activity-popover.tsx    # popover de criar/editar atividade
│   ├── bulk-edit-popover.tsx   # "Editar N atividades": categoria e/ou descrição de várias selecionadas de uma vez
│   ├── anchored-popover.tsx    # popover ancorado a um elemento (Popover do Base UI, animado ao abrir/fechar; painel embaixo no celular)
│   ├── schedule-edit-dialog.tsx  # modal "Editar" de um cronograma: nome e grade (menu do cronograma → Editar)
│   ├── categories-editor.tsx   # lista de categorias do modal: editar, cor, reordenar (Motion), excluir; campo "Nova categoria"
│   ├── account-menu.tsx        # menu da conta (fim da barra lateral): nome e e-mail, Tema e Sair da conta
│   ├── settings-panels.tsx     # a seção Categorias das Configurações (salva a cada mudança)
│   ├── details-panel.tsx       # "Mais detalhes": o botão do header e o painel ao lado da grade / drawer (app e link compartilhado)
│   ├── empty-state.tsx         # tela vazia padrão (ilustração ou ícone, título, texto e ação): profissionais, agenda, link
│   ├── share-dialog.tsx        # modal "Compartilhar" (menu do cronograma): criar link, copiar, parar
│   ├── view-popover.tsx        # popovers só para ver (link compartilhado): a atividade e o horário/agendamento
│   ├── grid-settings-editor.tsx  # campos da grade: dias da semana e período
│   ├── schedule-sidebar.tsx    # barra lateral de ícones: agenda, profissionais, + (criar) e configurações
│   ├── schedule-switcher.tsx   # bolinhas dos profissionais à esquerda da grade (trocar, menu de ações, reordenar)
│   ├── page-header.tsx         # header das páginas (agenda; no celular, também Cronogramas e Configurações): título no meio, logo à esquerda, ação à direita
│   ├── appointment-popover.tsx  # popover de agendar (num horário ou avulso; drawer no celular): título, descrição, local…
│   ├── appointment-fields.tsx  # campos com ícone e opções presencial/online do formulário de agendamento
│   ├── mobile-tab-bar.tsx      # celular: barra de abas para trocar entre Agenda, Cronogramas e Configurações
│   ├── logo.tsx                # logo do app (blocos nas cores do tema) com a animação de hover e clique
│   ├── tooltip.tsx             # botão com tooltip (Base UI)
│   ├── color-palette-picker.tsx  # paleta de cores (popover da cor da categoria)
│   ├── action-menu.tsx         # menu de ações (Menu do Base UI, com submenus): bolinha do cronograma e atividades
│   ├── popover.tsx             # painel suspenso (Popover do Base UI; usado pela paleta de cores)
│   ├── legend.tsx              # legenda das categorias (na impressão)
│   ├── schedule-details.tsx    # "Mais detalhes": cabeçalho Detalhes e o Summary do cenário aberto
│   ├── scenario-tabs.tsx       # rodapé da grade: os cenários como abas (abrir, + novo cenário, menu)
│   ├── scenario-menu.tsx       # menu de um cenário (abas do rodapé): Usar na agenda, Renomear, Excluir
│   ├── scenario-rename-field.tsx # campo de renomear cenário na aba (acompanha o texto; Enter ou ✓ salvam, Esc cancela)
│   ├── summary.tsx             # horas e atividades do cenário aberto, por categoria e por dia (Mais detalhes)
│   ├── select.tsx              # select com busca (Combobox do Base UI) e bolinhas de cor
│   └── modal.tsx               # modal base (Dialog do Base UI, animado ao abrir/fechar)
├── pages/                      # as telas (as rotas ficam em router.tsx; app.tsx escolhe qual mostrar)
│   ├── agenda-page.tsx         # tela da agenda: header com + e Filtros, o painel dos filtros e os horários (lista ou grade)
│   ├── landing.tsx             # landing page (hero, prévia interativa do app, cenários…)
│   ├── login-page.tsx          # modal Entrar (?login=true), no visual do "Novo profissional"
│   ├── schedules-page.tsx      # "Profissionais": a lista (aba no celular, ícone da barra lateral no desktop)
│   ├── settings-page.tsx       # página Configurações (desktop: barra à esquerda; celular: abas no topo)
│   ├── new-schedule-page.tsx   # tela de novo cronograma (nome e grade)
│   ├── schedule-page.tsx       # tela do cronograma: nome, "Mais detalhes" (painel ou drawer), a grade e as abas dos cenários
│   └── shared-schedule-page.tsx  # página pública do link (/s/{id} e /s/{id}/schedule): a agenda e a grade, só para ver
├── root.tsx                    # raiz das rotas: o link público (/s/{id}) ou o app
├── router.tsx                  # rotas (TanStack Router)
└── app.tsx
```

### Trocar localStorage por uma API

A aplicação só depende da interface `ScheduleRepository` (`src/data/schedule-repository.ts`):

```ts
interface ScheduleRepository {
  load(): Promise<AppData>
  save(data: AppData): Promise<void>
}
```

Há duas implementações: a do localStorage e a do Firestore (`src/data/firestore-repository.ts`, abaixo). Quem
escolhe qual usar é `useDataRepository` (`src/hooks/use-data-repository.ts`); para outra (por exemplo, uma API com
`fetch`), crie uma implementação e devolva-a ali. Ao trocar de repositório (entrar ou sair da conta), o
`useScheduleStore` carrega os dados do novo, zera o desfazer e nunca grava os dados de um no outro.

## Login do Google e dados na nuvem (Firebase)

Com o Firebase configurado, **o app só abre com login**: sem ele, qualquer tela do app vai para a landing com o modal **Entrar** aberto
(`/?login=true`), que, ao entrar, abre a tela pedida. A landing (`/`) continua aberta, com **Entrar** no header (abre o modal; "Criar
cronograma" também abre antes o modal Entrar e, ao entrar, o "Novo profissional"). Com login, os dados ficam no
**Firestore**, na conta, e abrem em qualquer dispositivo; no menu da conta (no fim da barra lateral; no celular, nas Configurações) aparecem a conta e **Sair da conta**.
Sem o Firebase configurado (ex.: desenvolvimento sem `.env.local`), o app abre sem login e usa o localStorage deste
navegador. O SDK do Firebase é carregado sob demanda: sem configuração, ele nem é baixado.

- **Primeiro login:** o que está neste navegador sobe para a conta e a cópia local é apagada (os dados passam a
  viver na conta). Se a conta já tem dados (login em outro dispositivo), valem os da conta, e os deste navegador
  ficam guardados aqui.
- **Sair:** grava o que estiver pendente e volta para a landing.
- **Offline:** o Firestore usa cache persistente (IndexedDB); o app abre sem internet e as alterações sobem quando a
  conexão volta. Se a conta não puder ser lida (ex.: primeiro acesso sem internet), aparece "Tentar de novo" ou
  "Sair da conta".
- **Gravação:** 400 ms depois da última alteração, só os documentos novos, mudados ou excluídos, em lotes
  (`src/lib/sync.ts`). Um arraste ou uma digitação viram uma gravação.
- **Limitação atual:** não há atualização em tempo real; alterações feitas em outro dispositivo (ou aba) aparecem ao
  recarregar. Se duas abas mudarem o mesmo item, vale a última gravação.

### Compartilhar por link

No menu do cronograma (bolinha à esquerda da grade; no celular, o ⋯ da lista), **Compartilhar** abre um modal: **Criar
link** publica uma cópia só de leitura do cronograma e mostra o link (`/s/{id}`), com **Copiar link** e **Parar de
compartilhar**. Qualquer pessoa com o link vê, sem login, a mesma agenda e a mesma grade do app, ocupando a tela toda:
o link abre os agendamentos do cronograma (a agenda, com os horários livres, os filtros de período e categoria e as
Todos/Livres/Agendados, no painel dos filtros) e `/s/{id}/schedule` mostra a grade (o cenário principal) com o **Mais detalhes** (o
botão à direita do header abre o painel ao lado da grade, ou o drawer em telas menores, com as horas e atividades por
categoria e por dia; a página só lê, neste aparelho, a preferência de deixar o painel aberto). No computador, uma barra
lateral como a do app, com o logo e os ícones **Agenda** e **Cronograma** (nome no tooltip); no celular, os dois numa
barra de abas embaixo e o logo à esquerda do header. O nome do cronograma fica sempre no meio do header. Ninguém edita pelo link: a grade não cria nem arrasta nada, mas clicar numa atividade (ou Enter nela)
abre o mesmo popover do app, só para ver (categoria, dia e horário, descrição); na agenda, clicar num horário abre o
popover do agendamento (título, data e horário, categoria, presencial ou online com o local ou o link, descrição) ou,
se estiver livre, o do horário. Clicar de novo, Esc ou um clique fora fecham; no celular, um drawer.

- A cópia fica em `shares/{id}` (o id é aleatório, impossível de adivinhar), no mesmo formato dos dados da conta, mas
  só com o cronograma (cenário principal), as atividades dele, as categorias que ele usa e os agendamentos dele; o
  resto da conta continua fechado. O app do dono a atualiza um segundo depois de cada mudança.
- **Parar de compartilhar**, excluir o cronograma ou desfazer (Ctrl+Z) a criação do link apagam a cópia: o link passa
  a mostrar "Link indisponível". Refazer publica de novo, com o mesmo link. Duplicar não compartilha a cópia.
- Precisa de login (a cópia é gravada no Firestore): sem o Firebase configurado, a opção não aparece.

Organização no Firestore (um documento por item, com o `id` dele; cronogramas e categorias guardam a posição em
`order`):

```
users/{uid}                        # criado no primeiro login
├── schedules/{scheduleId}
├── categories/{categoryId}
├── activities/{activityId}
└── appointments/{appointmentId}
shares/{shareId}                   # cópia pública de um cronograma compartilhado (qualquer um lê pelo id; só o dono grava)
```

### Configurar

1. No [Console do Firebase](https://console.firebase.google.com/), crie um projeto e adicione um **app da Web**;
   copie a configuração (`apiKey`, `authDomain`, `projectId`, `appId`).
2. **Authentication › Sign-in method:** ative o **Google**. Em **Authentication › Settings › Authorized domains**,
   adicione o domínio do deploy (ex.: `enguiadigital.github.io`; `localhost` já vem).
3. **Firestore Database:** crie o banco e, em **Rules**, cole o conteúdo de [`firestore.rules`](firestore.rules)
   (cada usuário só lê e grava `users/{uid}`; as cópias públicas em `shares/` qualquer um lê pelo id e só o dono
   grava) e publique. Ao mudar o arquivo, publique de novo.
4. **Desenvolvimento:** copie [`.env.example`](.env.example) para `.env.local` e preencha.
5. **Deploy:** no GitHub, em **Settings › Secrets and variables › Actions › Variables**, crie
   `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_PROJECT_ID` e `VITE_FIREBASE_APP_ID`
   (o workflow as passa para o build). Esses valores identificam o projeto e não são secretos: quem protege os
   dados são as regras do Firestore.
