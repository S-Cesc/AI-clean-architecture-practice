# Build i test — manual curt

Projecte TypeScript (`type: module`, TS 7, **pnpm**, Vitest 5.1.2).
**Cap comanda d'aquest manual executa `tsc` _i_ `vitest` alhora, ni emet tests.**

## Configuració

- **`tsconfig.json`** — base **typecheck**. `noEmit: true`, sense `rootDir`, `exclude: ["node_modules","dist","coverage"]`, `nodenext`, `target: esnext`, `moduleDetection: force`, `verbatimModuleSyntax`, `isolatedModules`, `types: ["node"]`, `allowImportingTsExtensions`, `rewriteRelativeImportExtensions`, `strict`, etc. Comprova `src` + `tests`.
- **`tsconfig.build.json`** — `extends ./tsconfig.json`. `noEmit: false`, `rootDir: "./src"`, `outDir: "./dist"`, `include: ["src/**/*"]`, `exclude: tests + node_modules + dist + coverage + **/*.spec.ts + **/*.test.ts`. Emet `.js` + `.d.ts` + `.js.map` + `.d.ts.map`. **No executa tests.**
- **`outDir`** només emet dins `dist`. `rewriteRelativeImportExtensions` reescriu `./X.ts`→`./X.js`. **Evita `TS6059`** (no hi ha `rootDir` a la base + `tests`).
- **`biome.json`.** Biome v2 checks formatting + lint + organize imports. `@biomejs/biome`. **`lint`.**
- Usa **`pnpm exec tsc`** (no `npx`; `devEngines` exigeix pnpm).

## Ordres

```bash
# 1) COMPROVAR COMPILACIÓ (només tipus, no genera res)
pnpm exec tsc --noEmit                 # o: pnpm tsc --noEmit
pnpm exec tsc --noEmit -p tsconfig.json

# 2) GENERAR /dist (no executa els tests)
pnpm exec tsc -p tsconfig.build.json   # emet ./dist (només src)

# Cadena recomanada (no barrejar noEmit de la base amb el build, són invocacions separades)
pnpm exec tsc --noEmit && pnpm exec tsc -p tsconfig.build.json

# 3) LINT + FORMAT (Biome; no executa tests ni `tsc`)
pnpm lint                              		# biome check .        [script package.json; biome.json]
pnpm lint:fix                          		# biome check --write . [script package.json]
pnpm exec biome check .                		# sense script
pnpm exec biome format .					# comprovar format
pnpm exec biome format --write .			# corregir format
pnpm exec biome check --write --only=organizeImports # cas organizeImports

# 3b) COMPROVAR ERRORS DE COMPILACIÓ D'UN ÚNIC FITXER
# `tsc` no admet barrejar `-p tsconfig.json` amb `camí/meu-fitxer`.
# Comprova el projecte i filtra els diagnostics de `camí/meu-fitxer`.
pnpm exec tsc --noEmit 2>&1 | grep -F 'camí/meu-fitxer'   # o: grep -i 'meu-fitxer'
# Biome (només aquest fitxer; no typechecking): pnpm exec biome check camí/meu-fitxer
pnpm exec biome format --write camí/meu-fitxer.ts	# corregir format només a camí/meu-fitxer.ts

# 4) EXECUTAR ELS TESTS (Vitest; no genera .js/.d.ts, no fa `tsc`, no crea dist)
# Les ordres `pnpm test`, `pnpm test:run` i `pnpm test:coverage` són DEFINIDES a package.json (scripts):
#   "test": "vitest",  "test:run": "vitest run",  "test:coverage": "vitest run --coverage"
pnpm test                              # vitest (watch)               [script package.json]
pnpm test:run                          # vitest run                   [script package.json]
pnpm test:run tests/domain/Expenditure.spec.ts
pnpm test:coverage                     # vitest run --coverage        [script package.json; @vitest/coverage-v8]
pnpm test:typecheck                    # vitest run --typecheck       [script package.json]
pnpm exec vitest run --coverage        # equivalent manual a test:coverage
pnpm exec vitest run --typecheck       # + typechecking alhora (no 'vitest typecheck run'; tsc --noEmit sota)
# typecheck-only: pnpm exec tsc --noEmit   (o vitest run --typecheck.only amb *.test-d.ts/*.spec-d.ts)

# 5) EXECUTAR EL PROGRAMA
pnpm main						# executar el programa		[script package.json]
pnpm exec tsx src/main.ts		# sense script
```

**No confondre:**

- `tsc` no executa tests; `vitest` no typechecka; `biome`. **Biome `check`.** lint + formatting + organize imports.
- **Biome instal·lat** (`@biomejs/biome`) + `biome.json` + `lint`,`lint:fix`.
- `tsc --noEmit` ≠ `vitest`: `tsc` no executa tests; `vitest` no typechecka.
- `tsconfig.json` té `noEmit: true`; `tsconfig.build.json` sobreescriu `noEmit:false`. Per generar `dist`, usa **`-p tsconfig.build.json`**, no `tsc` base.
- `pnpm test:run` executa Vitest, **no** `tsc`. L'emissió a `src`/`tests` provenia de `tsc` sense `noEmit`, no de Vitest.
- **`pnpm test`, `pnpm test:run`, `pnpm test:coverage`, `pnpm test:typecheck` són vàlides perquè estan definides a `package.json` `scripts`.** `pnpm test:coverage` = `vitest run --coverage` i requereix `@vitest/coverage-v8`.

## Netejar artefactes

```bash
rm -rf dist

# artefactes emesos dins src/ i tests/ (no fonts; no toca node_modules)
find src tests -type f \( -name '*.js' -o -name '*.d.ts' -o -name '*.js.map' -o -name '*.d.ts.map' \) -delete

# cachés de proves / cobertura
rm -rf node_modules/.vitest-cache node_modules/.vite coverage

# `.gitignore` suggerit: dist/ node_modules/ coverage/ *.tsbuildinfo src/**/*.js src/**/*.d.ts ...
```

## Verificar que no hi ha artefactes

```bash
find src tests -not -path '*/node_modules/*' \( -name '*.js' -o -name '*.d.ts' -o -name '*.js.map' -o -name '*.d.ts.map' \)
```
