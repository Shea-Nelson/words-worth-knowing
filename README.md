# Words worth knowing

Searchable personal glossary with Known / Review tracking, served at [https://shea-nelson.github.io/words-worth-knowing/](https://shea-nelson.github.io/words-worth-knowing/).

## Data

`data/terms.json` is the source of truth. UI code reads that file and does not hard-code terms. `data/source.canvas.tsx` is the original glossary source used to regenerate that JSON.

To append a term later, add an object to the `terms` array with a unique `id`, `term`, `category`, `added`, `source`, `sourceLabel`, `sourceHref`, `meaning`, `example`, and `ask`. If you add a new source, also add it to the `sources` map. To rebuild the JSON from the canvas source, run `npm run extract`.

The original canvas reused the id `nineslice` for two different 9-slice entries. Both terms are kept; the second is stored as `nineslice-2`.

## Local development

```bash
npm install
npm run dev
```

The Vite `base` is `/words-worth-knowing/`, matching GitHub Pages.

## Checks

```bash
npm run verify:terms
npm run build
npm run verify:app
```

`verify:terms` confirms all 404 terms, unique IDs, and intact source links. `verify:app` builds a preview and checks that every term renders, checking a word moves it to Known, the choice survives reload, and unchecking restores it.

## Deploy

Pushing `main` runs `.github/workflows/deploy.yml` and publishes `dist/` to GitHub Pages. In the repository settings, set Pages to **GitHub Actions**.
