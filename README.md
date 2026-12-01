# Cronograma

Aplicação web para montar cronogramas semanais: vários **cronogramas** (por exemplo, um por pessoa, equipe ou sala), cada um
com a própria grade (dias e período) e o próprio tema, e **categorias** compartilhadas por todos. A grade é semanal, em blocos de
30 minutos (por padrão de segunda a sábado, das 08:00 às 21:00; configurável por cronograma), com criação,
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

No primeiro acesso não há nenhum cronograma nem categoria: o app abre a tela "Novo cronograma" (nome, tema e grade), que
fica aberta até um ser criado (as categorias são criadas depois, no campo Categoria da atividade).
Para recomeçar do zero, limpe o localStorage do site.
Os dados ficam na chave `cronograma:data`.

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
| Copiar / colar | Ctrl+C copia a atividade selecionada, as várias selecionadas ou a aberta no popover. Ctrl+V cola as cópias (mesma categoria, descrição e duração) mantendo as distâncias de dias e horários entre elas: o canto superior esquerdo do grupo vai para a célula sob o mouse. Sem o mouse na grade, cola na coluna em foco (se houver, mantendo os horários) ou logo depois das originais, nos mesmos dias. Dá para colar em outro cronograma. No Mac, Cmd. |
| Desfazer / refazer | Ctrl+Z / Ctrl+Y (ou Ctrl+Shift+Z). No Mac, Cmd. |
| Cancelar um arraste | Esc. |

Durante o arraste aparece uma prévia tracejada da posição final. Se ela conflitar com outra atividade,
fica vermelha e, ao soltar, a alteração é revertida.

**Regras:** as atividades ficam dentro do período configurado (padrão 08:00–21:00) e dos dias habilitados, sempre dentro de um único dia, em múltiplos de 30 minutos,
e não podem se sobrepor no mesmo dia do mesmo cronograma (atividades que só se encostam, como 08:00–09:00 e
09:00–10:00, são permitidas).

**Layout:** à esquerda, uma barra lateral só com ícones: uma bolinha por cronograma (com as iniciais; o nome aparece no tooltip; clique para trocar; clique de novo na do cronograma aberto, ou clique com o botão
direito em qualquer uma, para abrir o menu de ações dele: Renomear, Tema, Grade, Duplicar, Imprimir e Excluir;
no hover, a bolinha do cronograma aberto mostra ⋯) e o **+** para criar um cronograma novo. Arrastar uma bolinha muda a ordem. A grade fica num card colado na barra lateral e nas bordas direita e de baixo da tela (canto superior esquerdo arredondado,
sombra bem sutil, sem bordas), sem linhas separando a barra
lateral. O painel de horas fica num card igual, ao lado da grade (no celular, abaixo dela). Acima da grade ficam o nome do
cronograma e, à direita, o botão de **Horas na semana** (liga/desliga o painel; fica ativo, com fundo branco e o ícone na cor do tema, enquanto ele está aberto).

- **Novo cronograma:** o botão **+** da barra lateral (no celular, "Novo cronograma" na lista) abre uma tela inteira em branco
  com o nome, o tema (✎ no canto da bolinha, ao lado do nome) e a grade (dias e período, começando na padrão). Os destaques da
  tela já seguem o tema escolhido. **Criar cronograma** cria e abre a página dele (um Ctrl+Z desfaz); Esc, × ou Cancelar fecham
  sem criar. Excluir o último cronograma é permitido: a tela aparece e fica aberta até um novo ser criado (o Ctrl+Z continua
  desfazendo a exclusão). O cronograma aberto é lembrado. **Duplicar** copia também a grade e o tema.
- **Grade do cronograma** (menu do cronograma → Grade): escolhe os dias da semana exibidos (de segunda a domingo) e o período
  (início e fim, de 00:00 a 24:00, de 30 em 30 minutos) só daquele cronograma. Fica em rascunho até **Salvar** (um Ctrl+Z desfaz).
  Se alguma atividade dele ficar fora dos novos dias ou do novo período, o app avisa quantas são e as exclui ao salvar.
  Ao colar atividades em outro cronograma, vale a grade do cronograma de destino.
- **Tema do cronograma** (menu do cronograma → Tema): um submenu com "Padrão" (fundo cinza claro, `neutral-100`, e destaques escuros) e as
  famílias de cor do Tailwind, cada uma com a bolinha no tom 700 e ✓ na atual. A escolha vale na hora (um Ctrl+Z desfaz).
  Enquanto o cronograma está aberto, a página toda segue o tema dele, na escala do Tailwind: ícone e destaques no tom 700, fundo no 50,
  bordas no 200 (linhas suaves no 100 e as das horas cheias no 300) e textos no 950 com opacidade (títulos 100%, rótulos 80%,
  secundários 60%, ícones e placeholders 45%). A grade, os menus suspensos, os popovers e os modais continuam com fundo branco
  (classe `theme-neutral`). Os temas ficam em `index.css` (`[data-theme]`). As bolinhas dos cronogramas (barra lateral e lista do
  celular) ficam na cor de cada um (fundo no 50, iniciais no 700). Na lista de cronogramas do celular, nenhum está aberto: tema
  padrão. Na impressão o fundo fica branco.
- **Renomear cronograma:** clique no nome dele acima da grade (ou Renomear no menu), digite e tecle Enter (ou clique fora). Esc cancela.
- **Horas na semana** (ícone de relógio à direita do nome): abre e fecha à direita o painel com o total de horas e de atividades da semana e as
  horas por categoria. A preferência é lembrada.
- **Excluir** (menu do cronograma): exclui o cronograma e as atividades dele, após confirmação (um Ctrl+Z desfaz).

**Ferramentas:**

- **Escolher a categoria de uma atividade:** no popover, o campo "Categoria" tem busca. Se nada for encontrado, "Criar categoria …"
  (ou Enter) cria na hora uma categoria com o texto buscado (com a próxima cor livre da paleta) e já o escolhe na atividade.
  Cor e ordem podem ser ajustadas depois em Gerenciar categorias.
- **Categorias** (Reunião, Intervalo/Almoço…): o lápis ✎ ao lado do campo Categoria no popover da atividade (**Gerenciar categorias**). Crie, renomeie, troque a cor
  (clique no quadrado de cor para abrir a paleta com os tons 300 do Tailwind), exclua ou reordene as categorias (arraste pela
  alça ⋮⋮, ou foque a alça e use ↑/↓). A ordem é a usada na escolha da categoria e na legenda. As mudanças são aplicadas ao
  clicar em Salvar. Excluir uma categoria em uso exclui também as atividades dela, depois de uma confirmação.
- **Duplicar** (menu do cronograma): cria um cronograma novo chamado "Nome (cópia)" com todas as atividades
  da atual e abre a cópia. Cópias repetidas viram "(cópia 2)", "(cópia 3)"…
- **Copiar um dia para outro:** clique no cabeçalho do dia, Ctrl+C, clique no(s) dia(s) de destino (Ctrl+clique para vários) e Ctrl+V.
- **Imprimir** (menu do cronograma): imprime o cronograma aberto numa página A4 deitada, com a legenda.
  Para gerar PDF, escolha "Salvar como PDF" no diálogo de impressão.

No celular a grade mostra um dia por vez, com abas para trocar de dia.

## Estrutura

Modelo de dados (`src/types.ts`). O localStorage guarda o `AppData`:

```ts
type Schedule = { id: string; name: string; grid: GridSettings; color?: string } // cronograma: grade e tema (família do Tailwind, ex.: 'blue')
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
type AppData = { schedules: Schedule[]; categories: Category[]; activities: Activity[] } // tudo o que é salvo
```

```
src/
├── types.ts                    # Schedule, Category, Activity, GridSettings, AppData
├── lib/                        # funções puras (testadas)
│   ├── time.ts                 # constantes da grade, snap de 30 min, conversão px ↔ minutos, formatação
│   ├── conflict.ts             # detecção de sobreposição e validação de atividades
│   ├── operations.ts           # alterações imutáveis (cronogramas, categorias, grade, tema, colar…)
│   ├── settingsDraft.ts        # regras dos rascunhos (categorias e grade)
│   ├── validation.ts           # valida os dados carregados (localStorage)
│   ├── color.ts                # contraste automático (texto preto ou branco)
│   ├── palette.ts              # cores das categorias (tons 300) e temas dos cronogramas (famílias do Tailwind)
│   └── *.test.ts
├── data/
│   ├── scheduleRepository.ts   # camada de acesso a dados (localStorage) e preferências de interface
│   ├── defaults.ts             # dados iniciais (vazios) e dados de exemplo (testes)
│   └── scheduleRepository.test.ts
├── hooks/
│   ├── usePresence.ts          # mantém modais montados enquanto animam a saída
│   ├── useScheduleStore.ts     # estado + histórico de desfazer/refazer + persistência
│   ├── useGridDrag.ts          # criar / mover / redimensionar com pointer events
│   └── useKeyboardShortcuts.ts
├── components/
│   ├── ScheduleGrid.tsx        # grade com cabeçalho e coluna de horários fixos
│   ├── ActivityBlock.tsx       # atividade e prévia (ghost) de arraste
│   ├── ActivityPopover.tsx     # popover de criar/editar atividade
│   ├── AnchoredPopover.tsx     # popover ancorado a um elemento (Popover do Base UI, animado ao abrir/fechar; painel embaixo no celular)
│   ├── ScheduleGridDialog.tsx  # modal da grade de um cronograma (menu do cronograma → Grade)
│   ├── CategoriesEditor.tsx    # Gerenciar categorias (no popover da atividade): editar, cor, reordenar (animado com Motion), excluir
│   ├── GridSettingsEditor.tsx  # campos da grade: dias da semana e período
│   ├── ScheduleSidebar.tsx     # barra lateral de ícones: bolinhas dos cronogramas e + novo
│   ├── MobileHome.tsx          # celular: lista dos cronogramas
│   ├── NewSchedulePage.tsx     # tela de novo cronograma (nome, tema e grade)
│   ├── ScheduleThemePicker.tsx # prévia da bolinha com o ✎ que abre a paleta de temas (Padrão + cores do Tailwind)
│   ├── Tooltip.tsx             # botão com tooltip (Base UI)
│   ├── EditableTitle.tsx       # nome do cronograma editável com um clique
│   ├── ColorPalettePicker.tsx  # paleta de cores (popover da cor da categoria)
│   ├── ActionMenu.tsx          # menu de ações (Menu do Base UI, com submenus, ex.: Tema): bolinha do cronograma e atividades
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
  load(): Promise<AppData>
  save(data: AppData): Promise<void>
}
```

Crie outra implementação (por exemplo, com `fetch`) e passe-a para `useScheduleStore` em `App.tsx`.
Os métodos já são assíncronos. Hoje o estado inteiro é salvo a cada alteração; com uma API,
o mais indicado é salvar com debounce ou trocar para operações granulares.
