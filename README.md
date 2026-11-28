# Cronograma

Aplicação web para montar cronogramas semanais. Cada **cronograma** define a grade (dias e período) e as categorias, e
tem várias **agendas** que seguem essas regras (por exemplo, uma por pessoa, equipe ou sala):
grade semanal em blocos de 30 minutos (por padrão de segunda a sábado, das 08:00 às 21:00; configurável), com criação,
movimentação e redimensionamento de atividades por clique e arraste.

**Stack:** React 19 + TypeScript + Vite, Tailwind CSS v4, Base UI (`@base-ui/react`: Combobox, Dialog, Menu, Popover, Tooltip), Motion (animação ao reordenar as
categorias), Vitest. O arraste usa pointer events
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
npm run build      # checagem de tipos + build de produção em dist/
npm run preview    # serve o build de produção
npm run lint       # oxlint
```

No primeiro acesso não há nenhum cronograma: o app abre a tela "Novo cronograma" (nome, tema e grade);
ao criar, o cronograma já vem com uma agenda vazia ("Minha agenda") e sem categorias (crie no campo Categoria da atividade).
Para recomeçar do zero, limpe o localStorage do site.
Os dados ficam na chave `cronograma:data:v4`; chaves de versões antigas do app (inclusive a v3, com "espaços de trabalho") são
apagadas automaticamente.

## Como usar

| Ação | Como |
| --- | --- |
| Criar atividade | Clique numa célula vazia e arraste na vertical; ao soltar, um bloco provisório marca o lugar e um popover ao lado dele pede a categoria e a descrição. Um clique simples cria uma atividade de 30 min. |
| Mover | Arraste a atividade para outro horário ou outro dia. |
| Redimensionar | Puxe a borda superior ou inferior da atividade. |
| Selecionar | Clique na atividade: ela fica em foco, com as alças de esticar o horário (em cima e embaixo) à mostra e o botão ✎. |
| Editar | Clique de novo na atividade em foco, botão ✎, clique duplo nela ou Enter com ela em foco: abre um popover ao lado dela, que também permite trocar dia e horário. Clique fora ou Esc fecha sem salvar. |
| Excluir | Ícone de lixeira no popover, ou tecla Delete/Backspace com a(s) atividade(s) selecionada(s) (com ou sem o popover aberto; dentro de campos de texto as teclas apagam o texto normalmente). |
| Selecionar dias | Clique no cabeçalho do dia (ex.: "Segunda"): a coluna fica em foco e todas as atividades dela são selecionadas. Ctrl+clique em outros cabeçalhos acumula dias em foco (Ctrl+clique num dia já em foco o tira); Ctrl+clique em atividades mantém o foco. Clicar de novo no único dia em foco desfaz. Sem o mouse na grade, o Ctrl+V cola nos dias em foco mantendo os horários; atividades copiadas de um único dia são coladas em cada dia em foco (ex.: clique em "Segunda", Ctrl+C, clique em "Quinta", Ctrl+clique em "Sábado", Ctrl+V). |
| Selecionar várias | Ctrl+clique (Cmd+clique no Mac) adiciona ou tira uma atividade da seleção, sem abrir o popover. Delete, Ctrl+C e Ctrl+V valem para todas as selecionadas. Esc limpa a seleção. |
| Copiar / colar | Ctrl+C copia a atividade selecionada, as várias selecionadas ou a aberta no popover. Ctrl+V cola as cópias (mesma categoria, descrição e duração) mantendo as distâncias de dias e horários entre elas: o canto superior esquerdo do grupo vai para a célula sob o mouse. Sem o mouse na grade, cola na coluna em foco (se houver, mantendo os horários) ou logo depois das originais, nos mesmos dias. Dá para colar em outra agenda. No Mac, Cmd. |
| Desfazer / refazer | Ctrl+Z / Ctrl+Y (ou Ctrl+Shift+Z). No Mac, Cmd. |
| Cancelar um arraste | Esc. |

Durante o arraste aparece uma prévia tracejada da posição final. Se ela conflitar com outra atividade,
fica vermelha e, ao soltar, a alteração é revertida.

**Regras:** as atividades ficam dentro do período configurado (padrão 08:00–21:00) e dos dias habilitados, sempre dentro de um único dia, em múltiplos de 30 minutos,
e não podem se sobrepor no mesmo dia da mesma agenda (atividades que só se encostam, como 08:00–09:00 e
09:00–10:00, são permitidos).

**Layout:** à esquerda, uma barra lateral só com ícones: no topo, o quadrado do **cronograma** aberto; depois, uma bolinha por agenda (com as iniciais; o nome aparece no tooltip; clique para trocar; clique de novo na da agenda aberta, ou clique com o botão
direito em qualquer uma, para abrir o menu de ações dela: Renomear, Duplicar, Imprimir e Excluir;
no hover, a bolinha da agenda aberta mostra ⋯) e o **+** para criar uma agenda nova. A grade fica num card colado na barra lateral e nas bordas direita e de baixo da tela (canto superior esquerdo arredondado,
sombra bem sutil, sem bordas), sem linhas separando a barra
lateral. O painel de horas fica num card igual, ao lado da grade (no celular, abaixo dela). Acima da grade ficam o nome da
agenda e, à direita, o botão de **Horas na semana** (liga/desliga o painel; fica ativo, na cor do tema, enquanto ele está aberto).

- **Cronogramas:** cada cronograma (ex.: clínica, escola, faculdade) tem suas próprias agendas, categorias,
  atividades e configuração da grade. Clique no quadrado do topo da barra lateral para abrir o menu do cronograma: no topo, o ícone e o nome dele; depois
  a lista de cronogramas (cada um com seu ícone e ✓ no aberto; clique troca) e **Novo cronograma**. Ao criar um novo,
  uma tela em branco pede o nome, o tema e a grade (dias e período); o cronograma começa sem categorias (crie no campo Categoria da atividade) e com uma agenda
  ("Minha agenda"). Renomear o cronograma aberto fica em Configurações, e excluir na lixeira do cabeçalho delas, ao lado do ×.
  Excluir o último cronograma é permitido: a tela de
  criar cronograma aparece e fica aberta até um novo ser criado. Ao trocar de cronograma, a seleção, a área de transferência e o histórico de desfazer são
  limpos. O cronograma aberto é lembrado.
- **Configurações** (menu do cronograma): um modal com tudo numa página só: **Cronograma** (ícone, nome e tema) e **Grade**; a lixeira
  no cabeçalho, ao lado do ×, exclui o cronograma (como no popover da atividade). Nome, cor e grade ficam em rascunho até **Salvar**, que aplica tudo de uma vez (um só Ctrl+Z desfaz);
  Cancelar descarta. No celular, a engrenagem do topo abre as configurações (num drawer, com a mesma lixeira no cabeçalho).
- **Nova agenda:** o botão **+** da barra lateral cria uma agenda vazia e abre a página dela, já com o nome
  selecionado para você digitar.
- **Grade** (nas Configurações): escolhe os dias da semana exibidos (de segunda a domingo) e o período (início e fim,
  de 00:00 a 24:00, de 30 em 30 minutos). Vale para todas as agendas.
  Se alguma atividade ficar fora dos novos dias ou do novo período, o app avisa quantas são e as exclui ao salvar.
- **Tema do cronograma** (Configurações: botão ✎ no canto do ícone do cronograma, ao lado do nome): abre a paleta, como na cor da categoria, para escolher uma família de cor do Tailwind
  (ou "Padrão": fundo da página cinza claro, `neutral-100`). Ela vira o tema do cronograma, todo na escala do Tailwind: ícone no tom 700, fundo da página no 50,
  bordas no 200 (linhas suaves no 100 e as das horas cheias no 300) e textos sempre no tom 950 com opacidade
  (títulos 100%, rótulos 80%, textos secundários 60%, ícones e placeholders 45%; sem cor, slate-950).
  A grade da agenda, os menus suspensos, os popovers (atividade, paleta, select) e os modais não mudam: ficam
  sempre com fundo branco, divisórias e textos cinza (classe `theme-neutral`). Os temas ficam em `index.css` (`[data-theme]`,
  com as variáveis `--color-*`). Ao escolher, a página já mostra a cor como prévia; ela só fica salva com o Salvar
  (e um Ctrl+Z desfaz). Na impressão o fundo fica branco.
- **Renomear agenda:** clique no nome dela acima da grade, digite e tecle Enter (ou clique fora). Esc cancela.
- **Horas na semana** (ícone de relógio à direita do nome): abre e fecha à direita o painel com o total de horas e de atividades da semana e as
  horas por categoria. A preferência é lembrada.
- **Excluir** (menu da agenda): exclui a agenda e as atividades dela, após confirmação.

**Ferramentas:**

- **Escolher a categoria de uma atividade:** no popover, o campo "Categoria" tem busca. Se nada for encontrado, "Criar categoria …"
  (ou Enter) cria na hora uma categoria com o texto buscado (com a próxima cor livre da paleta) e já o escolhe na atividade.
  Cor e ordem podem ser ajustadas depois em Gerenciar categorias.
- **Categorias** (Reunião, Intervalo/Almoço…): o lápis ✎ ao lado do campo Categoria no popover da atividade (**Gerenciar categorias**). Crie, renomeie, troque a cor
  (clique no quadrado de cor para abrir a paleta com os tons 300 do Tailwind), exclua ou reordene as categorias (arraste pela
  alça ⋮⋮, ou foque a alça e use ↑/↓). A ordem é a usada na escolha da categoria e na legenda. As mudanças são aplicadas ao
  clicar em Salvar. Excluir uma categoria em uso exclui também as atividades dela, depois de uma confirmação.
- **Duplicar** (menu da agenda): cria uma agenda nova chamada "Nome (cópia)" com todas as atividades
  da atual e abre a cópia. Cópias repetidas viram "(cópia 2)", "(cópia 3)"…
- **Copiar um dia para outro:** clique no cabeçalho do dia, Ctrl+C, clique no(s) dia(s) de destino (Ctrl+clique para vários) e Ctrl+V.
- **Imprimir** (menu da agenda): imprime a agenda selecionada numa página A4 deitada, com a legenda.
  Para gerar PDF, escolha "Salvar como PDF" no diálogo de impressão.

No celular a grade mostra um dia por vez, com abas para trocar de dia.

## Estrutura

Modelo de dados (`src/types.ts`). Cada cronograma guarda um `AppData`; o localStorage guarda o `RootData`:

```ts
type Agenda = { id: string; name: string }                     // agenda
type ActivityType = { id: string; name: string; color: string } // categoria (no código: tipo de atividade)
type Activity = {                                               // atividade
  id: string
  agendaId: string
  typeId: string
  day: 0 | 1 | 2 | 3 | 4 | 5 | 6   // 0 = segunda … 6 = domingo
  startMinutes: number             // minutos desde 00:00, ex.: 480 = 08:00
  endMinutes: number
  description?: string
}
type ScheduleSettings = { days: DayIndex[]; startMinutes: number; endMinutes: number }
type AppData = { agendas: Agenda[]; activityTypes: ActivityType[]; activities: Activity[]; settings: ScheduleSettings }
type Schedule = { id: string; name: string; color?: string; data: AppData } // cronograma (color = família do Tailwind, ex.: 'blue')
type RootData = { schedules: Schedule[] }                        // tudo o que é salvo
```

```
src/
├── types.ts                    # Agenda, ActivityType, Activity, ScheduleSettings, AppData, Schedule, RootData
├── lib/                        # funções puras (testadas)
│   ├── time.ts                 # constantes da grade, snap de 30 min, conversão px ↔ minutos, formatação
│   ├── conflict.ts             # detecção de sobreposição e validação de atividades
│   ├── operations.ts           # alterações imutáveis (duplicar, remover, colar…)
│   ├── settingsDraft.ts        # regras do rascunho do modal de configurações
│   ├── schedules.ts            # operações sobre os cronogramas (trocar, criar, renomear, excluir)
│   ├── validation.ts           # valida dados externos (localStorage / JSON importado), incluindo os cronogramas
│   ├── color.ts                # contraste automático (texto preto ou branco)
│   ├── palette.ts              # cores das categorias (tons 300) e dos fundos das agendas (tons 50)
│   └── *.test.ts
├── data/
│   ├── scheduleRepository.ts   # camada de acesso a dados (localStorage) + export/import JSON
│   ├── defaults.ts             # categorias padrão, dados de um cronograma novo e dados de exemplo (testes)
│   └── scheduleRepository.test.ts
├── hooks/
│   ├── usePresence.ts          # mantém modais montados enquanto animam a saída
│   ├── useScheduleStore.ts     # estado + histórico de desfazer/refazer + persistência
│   ├── useGridDrag.ts          # criar / mover / redimensionar com pointer events
│   └── useKeyboardShortcuts.ts
├── components/
│   ├── AgendaGrid.tsx          # grade com cabeçalho e coluna de horários fixos
│   ├── ActivityBlock.tsx       # atividade e prévia (ghost) de arraste
│   ├── ActivityPopover.tsx     # popover de criar/editar atividade
│   ├── AnchoredPopover.tsx     # popover ancorado a um elemento (Popover do Base UI, animado ao abrir/fechar; painel embaixo no celular)
│   ├── SettingsDialog.tsx      # modal de configurações (cronograma e grade numa página só; lixeira no cabeçalho)
│   ├── ActivityTypesEditor.tsx # Gerenciar categorias (no popover da atividade): editar, cor, reordenar (animado com Motion), excluir
│   ├── GridSettingsEditor.tsx  # seção grade: dias da semana e período
│   ├── AgendaSidebar.tsx       # barra lateral de ícones: cronograma, bolinhas das agendas, + novo
│   ├── ScheduleThemePicker.tsx # prévia do ícone com o ✎ que abre a paleta de temas (Padrão + cores do Tailwind)
│   ├── ScheduleAvatar.tsx      # ícone do cronograma (iniciais na cor dele)
│   ├── ScheduleSwitcher.tsx    # quadrado do cronograma e menu (configurações, trocar, criar)
│   ├── NewSchedulePage.tsx     # tela de criar cronograma (nome e grade)
│   ├── Tooltip.tsx             # botão com tooltip (Base UI)
│   ├── EditableTitle.tsx       # nome da agenda editável com um clique
│   ├── ColorPalettePicker.tsx  # paleta de cores (popover da cor da categoria e grade do menu da bolinha)
│   ├── ActionMenu.tsx          # menu de ações (Menu do Base UI, com submenus): bolinha e cronograma
│   ├── Popover.tsx             # painel suspenso (Popover do Base UI; usado pela paleta de cores)
│   ├── Legend.tsx              # legenda das categorias (na impressão)
│   ├── HoursSummary.tsx        # horas e atividades da semana, por categoria
│   ├── Select.tsx              # select com busca (Combobox do Base UI) e bolinhas de cor
│   └── Modal.tsx               # modal base (Dialog do Base UI, animado ao abrir/fechar)
└── App.tsx
```

### Trocar localStorage por uma API

A aplicação só depende da interface `ScheduleRepository` (`src/data/scheduleRepository.ts`):

```ts
interface ScheduleRepository {
  load(): Promise<RootData>
  save(data: RootData): Promise<void>
}
```

Crie outra implementação (por exemplo, com `fetch`) e passe-a para `useScheduleStore` em `App.tsx`.
Os métodos já são assíncronos. Hoje o estado inteiro é salvo a cada alteração; com uma API,
o mais indicado é salvar com debounce ou trocar para operações granulares.
