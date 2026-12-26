# Words worth knowing

Searchable personal glossary with Known / Review tracking, served at [https://shea-nelson.github.io/words-worth-knowing/](https://shea-nelson.github.io/words-worth-knowing/).

## Data

`data/terms.json` is the source of truth. UI code reads that file and does not hard-code terms.

To append a term later, add an object to the `terms` array with a unique `id`, `term`, `category`, `added`, `source`, `sourceLabel`, `sourceHref`, `meaning`, `example`, and `ask`. If you add a new source, also add it to the `sources` map.

Each term has a unique `id` and a unique `term` name.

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

`verify:terms` confirms the glossary has unique IDs, unique term names, known fields only, and intact source links. `verify:app` builds a preview and checks that every term in `data/terms.json` renders, checking a word moves it to Known, the choice survives reload, and unchecking restores it.

## Deploy

Pull requests run the same verify and build checks without publishing. Pushing `main` runs `.github/workflows/deploy.yml` and publishes `dist/` to GitHub Pages. In the repository settings, set Pages to **GitHub Actions**.
