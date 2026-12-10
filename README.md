# Aprovació de despeses

Aplicació TypeScript per introduir despeses dels empleats i resoldre-les com a aprovades o rebutjades. Els usuaris amb rol `manager` o `finance` poden aprovar i rebutjar despeses, sempre que no siguin despeses pròpies; `finance` pot resoldre qualsevol despesa, mentre que `manager` només pot resoldre les que requereixen el seu rol.

Aquest és un projecte generat amb l'assistència de l'AI d'OpenCode v2.2.7 (model Seaglass Alpha Free).

## Tecnologies

- **TypeScript `7.0.2`.** S'ha instal·lat amb **pnpm `12.23.0`**; les dependències i el lockfile es gestionen amb `pnpm`. Els fitxers TypeScript s'executen inicialment amb `tsx`, sense generar JavaScript.
- **Biome `2.6.10`.** Lint, formatatge (_pretty printing_) i organització d'imports. Configuració a `biome.json`.
  - `pnpm lint`
  - `pnpm lint:fix`
- **Vitest `5.1.2`.** Tests unitaris i d'integració lleugers, amb tests a `tests`.
  - `pnpm test`
  - `pnpm test:run`
  - `pnpm test:coverage` (proveïdor `@vitest/coverage-v8` `5.1.2`)
- **`tsx` `4.23.15`.** Execució directa de TypeScript. El script `pnpm main` el fa servir.
- **`@types/node` `26.6.11`.** Tipus de l'entorn Node.js.
- Compilació de producció a `dist` amb `tsc`, segons `tsconfig.build.json`. No hi ha dependències de runtime de tercers.

L'àlies `@/*` apunta a `src/*`. L'execució amb `tsx`, recomanada per `pnpm main`, i la comprovació amb `tsc`, el resolen. `tsc` **no reescriu** els alias `@/*` en els imports dels fitxers emesos a `dist`; per executar aquests fitxers directament amb Node cal un _loader_ o _resolver_ d'àlies.

## Arquitectura

Segueix els principis de **Clean Architecture**. La capa de domini no depèn de la infraestructura; la capa d'aplicació defineix els casos d'ús i els ports; la infraestructura proporciona implementacions; `main` fa de _composition root_ i interfície CLI.

```text
.
├── src
│   ├── application
│   │   ├── ports                 # Contrats: repositoris, rellotge, Result
│   │   └── use-cases             # Submit, Resolve, Approve, Reject...
│   │       └── internal          # Suport intern de resolució
│   ├── domain
│   │   ├── entities              # Expense, User
│   │   ├── events                # Esdeveniments de domini
│   │   ├── shared                # Role, Brand, errors comuns
│   │   └── value-objects         # Money, LocalDate, identificadors...
│   ├── infraestructure           # [nom existent del repositori]
│   │   ├── adapters              # InMemoryExpensesRepository, InMemoryUsersRepository, Uuid
│   │   ├── http
│   │   └── persistence           # Dades inicials; usuaris.json
│   ├── expense-visibility.ts     # Filtrat de visibilitat per rol
│   └── main.ts                   # CLI + connexió de dependències
├── tests
│   ├── application
│   │   ├── ports
│   │   └── use-cases
│   ├── domain
│   └── infraestructure
├── biome.json
├── package.json
├── pnpm-lock.yaml
├── tsconfig.json
├── tsconfig.build.json
└── vitest.config.ts
```

### Flux principal

1. `main` carrega els usuaris inicials de `src/infraestructure/persistence/usuaris.json`.
2. Crea repositoris en memòria, `SubmitExpense`, `ResolveExpense`, `Clock` i `IdGenerator`.
3. `SubmitExpense` valida el sol·licitant i crea una `Expense`, aplicant les regles d'aprovació, rebuig automàtic i nivell de `resolverRole`.
4. `ResolveExpense` crea `ApproveExpense` o `RejectExpense`.
5. `ApproveExpense` i `RejectExpense` comproven que l'usuari pot resoldre la despesa i la guarden com a `approved` o `rejected`.
6. El repositori d'expenses només viu durant l'execució; no es persisteixen les despeses introduïdes entre execucions.

Els casos d'ús treballen amb `Result` per a errors recuperables; `Failure.reason` descriu l'error i `Failure.cause`, quan existeix, encadena la causa original. Els errors inesperats es poden capturar a la interfície CLI.

## Execució

Requisit: **Node.js** compatible i **pnpm `12.23.0`**.

```bash
pnpm install
pnpm main
```

`pnpm main` executa `tsx src/main.ts`. Per finalitzar, tria **Sortir**; també es pot triar **Tornar** per canviar d'usuari.

### Comprovacions

```bash
# Tipus, sense emetre fitxers
pnpm exec tsc --noEmit

# Tests
pnpm test:run

# Lint + format + organització d'imports
pnpm lint

# Aplicar correccions segures
pnpm lint:fix

# Compilar src a dist
pnpm exec tsc -p tsconfig.build.json
```

## Guia de `main`

En iniciar, tria un usuari. Els usuaris disponibles són els carregats de `usuaris.json`, amb rols `employee`, `manager` i `finance`. També hi ha l'opció **Sortir**.

Rols actuals:

- `employee`: pot introduir despeses; no pot aprovar ni rebutjar.
- `manager`: pot aprovar/rebutjar despeses pendents que no siguin pròpies i que requereixin `manager`; no pot resoldre despeses que requereixen `finance`.
- `finance`: pot aprovar/rebutjar despeses pendents que no siguin pròpies, incloent les que requereixen `manager` o `finance`.

Opcions dins d'un usuari:

### Introduir una despesa

- **Introduir una despesa**
- Data en format `YYYY-MM-DD`; per defecte, avui.
- Categoria: `travel`, `meals`, `equipment`, `training`, `personal`.
- Descripció no buida.
- Import en euros; accepta comes o punts decimals i ha de ser positiu.

El cas d'ús converteix l'import en cèntims. Per a despeses no `personal`:

- `amount <= 10000` cèntims (100 euros): aprovació automàtica.
- `10000 < amount <= 100000` (100–1000 euros): pendent per `manager`.
- `amount > 100000` (més de 1000 euros): pendent per `finance`.
- Les despeses `personal` es rebutgen automàticament.
- `resolverRole`, `manager` o `finance`, indica el rol mínim requerit per resoldre una despesa pendent.

### Veure despeses

- **Veure despeses pendents d'aprovació**
- **Veure despeses aprovades**
- **Veure despeses rebutjades**

Cada vista mostra només l'estat corresponent i aplica el filtrat per rol:

- `finance`: veu totes les despeses.
- `manager`: no veu les seves pròpies despeses que requereixen `finance`, ni les seves pròpies despeses aprovades/rebutjades per `finance`.
- `employee`: no veu despeses que requereixen `manager` o `finance`, ni despeses aprovades/rebutjades per `manager` o `finance`.

Les despeses aprovades/rebutjades automàticament no compten com a resoltes per `manager` o `finance`. Els detalls impresos inclouen identificador, data, categoria, descripció, sol·licitant i `resolverRole`.

### Resoldre una despesa pendent

- **Resoldre una despesa pendent**
- La llista de pendents s'obté del repositori.
- Tria el número d'una despesa; una resposta buida acaba la selecció de despesa.
- **Approve**: aprova la despesa.
- **Reject**: rebutja la despesa i demana un **motiu de rebuig** no buit.
- **Tornar**: torna al menú sense resoldre-la.

No es pot resoldre una despesa pròpia, una despesa ja resolta, una despesa inexistent, o una despesa que requereixi un rol superior. `manager` no pot resoldre despeses amb `resolverRole = "finance"`; `finance` pot resoldre tant `manager` com `finance`. Els empleats amb rol `employee` no tenen autorització per resoldre.

### Canviar d'usuari o sortir

- **Tornar (canviar d'usuari)** torna a la selecció d'usuari.
- **Sortir** acaba l'aplicació.
