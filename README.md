# virens

[![build + deploy](https://github.com/gbdev/virens/actions/workflows/deploy.yml/badge.svg)](https://github.com/gbdev/virens/actions/workflows/deploy.yml)

Experimental Homebrew Hub frontend in Nuxt 3, consuming the new [Homebrew Hub API](https://github.com/gbdev/homebrewhub/).

The UI component library used is [PrimeVue](https://www.primefaces.org/primevue).

## Setup

Install dependencies:

```bash
yarn
```

## Development Server

Start the development server on http://localhost:3000

```bash
yarn dev
```

By default, the base API is set to `https://hh3.gbdev.io`, you customise this by setting the `BASE_API_URL` environment variable to an instance of the [Homebrew Hub API](https://github.com/gbdev/homebrewhub) (be sure to have CORS [set up correctly](https://github.com/gbdev/homebrewhub/blob/main/hhub/settings.py) on that side).

If you're running the backend server locally, with the provided compose setup:

```
BASE_API_URL=http://localhost:8081 yarn dev
```

The backend's nginx must send `Cross-Origin-Resource-Policy: cross-origin` on `/static`, or the pages, being cross-origin isolated, won't show its images.

Browsers only isolate pages served over https or from `localhost`: opened from another device through its network address, the dev server works but can't run GBA games.

## Themes

The site follows the system's light or dark setting, unless the visitor picks one with the switcher in the top bar. Everything about how it looks is in `assets/styles/themes`:

- `dark.css` and `light.css`: one theme each, only a list of CSS variables under `:root[data-theme="..."]`;
- `palette.css`: variables shared by every theme (fonts, spacing, the named color scales);
- `primevue.css`: the PrimeVue components, styled through those variables;
- `index.css`: loads them all.

Components should use the variables rather than literal colors, except for things that look the same in every theme (console badges, the touch joypad). `composables/theme.js` sets `data-theme` on the page and remembers the visitor's choice. To add a theme, copy one of the two files, change its selector and values, import it in `index.css`, and add its name to `composables/theme.js` and its icon to `components/theme-switcher.vue`.

## Emulators

The GB/GBC emulation is powered by the [binjgb](https://github.com/binji/binjgb) emulator, running in the browser via WebAssembly, built from its `666cb0c` commit. To update it, build it with Emscripten (`make wasm` there, see its README), copy `out/Wasm/binjgb.wasm` to `public/js` and `out/Wasm/binjgb.js` to the root, and add `export default Binjgb;` at the end of the latter. The GBA emulation is provided in a similar fashion by [mGBA](https://mgba.io/), through the WebAssembly build of [thenick775's fork](https://github.com/thenick775/mgba/tree/feature/wasm) (v2.7.1), vendored in `public/mgba`. To update it, build a release of the fork (see `src/platform/wasm` there) and copy `mgba.wrapper.js`, `mgba.js`, `mgba.wasm` and `mgba.data` from the build to `public/mgba`.

mGBA runs on threads, so pages must be served cross-origin isolated (`Cross-Origin-Opener-Policy: same-origin`, `Cross-Origin-Embedder-Policy: require-corp`): the dev server does this (see `nuxt.config.ts`), in production Cloudflare does (see [Deploy](#deploy)). Isolated pages can only embed cross-origin resources that allow it, so servers we load images and scripts from must send `Cross-Origin-Resource-Policy: cross-origin`, and files from other sites (logos, badges) must be copied into `public/` rather than linked.

## Production

Build the application for production:

```bash
yarn build
```

Locally preview production build:

```bash
yarn preview
```

## Deploy

Deployment to [hh.gbdev.io](https://hh.gbdev.io) is handled by a GitHub Action:

- This GitHub repository has Pages set up to serve from the `gh-pages` branch;
- A **CNAME** DNS record on `hh.gbdev.io` points to GitHub servers;
- Every time there's a push to the `master` branch, the [deploy.yml](https://github.com/gbdev/virens/blob/master/.github/workflows/deploy.yml) GitHub Action gets triggered, running `npm run build` and uploading the result build in the `gh-pages` branch of this repository which in turns gets served by GitHub Pages;
- A "CNAME" file is in the build directory, containing "hh.gbdev.io";
- A '.nojekyll' file is needed to allow the `_nuxt` folder to be statically served (otherwise ignored by a standard Jekyll build).

GitHub Pages can't set headers, so the ones the GBA emulator needs come from Cloudflare, in front of it, with two Response Header Transform Rules in the `gbdev.io` zone:

- `http.host eq "hh.gbdev.io"`: set `Cross-Origin-Opener-Policy: same-origin` and `Cross-Origin-Embedder-Policy: require-corp`, on every response (mGBA's thread workers, `/mgba/mgba.js`, need them too);
- `http.host eq "hh3.gbdev.io" and starts_with(http.request.uri.path, "/static/")`: set `Cross-Origin-Resource-Policy: cross-origin`, so the pages can show the API's images and load its ROMs.

## Acknowledgements

[@binji](https://github.com/binji/binjgb) for the emulator and the additional browser code to make the wasm build work. mrioa and [aes](https://github.com/aesdotjs) for their nuxt knowledge.

_Virens_? The name of this project comes from _Flavo-virens_ and _Atro-virens_, two colors from [Saccardo's chromotaxy scale](https://en.wikipedia.org/wiki/File:Saccardo%27s_chromotaxy_scale.jpg), proposed by an Italian mycologist in 1894, for standardizing color naming of plant specimens. They are similar to the shades in the original Game Boy palette.
