# The live room

`worker.js` draws the room on the profile at the moment somebody opens it, with the time and weather in Dubai. It runs on a free Cloudflare account and needs no keys or settings.

1. In the Cloudflare dashboard open Workers & Pages, create a Worker named `harbour-office` from the Hello World starter and deploy it.
2. Choose Edit code, replace everything with the contents of `worker.js`, and deploy again.
3. Open `/health` on the Worker's address. It answers with the current time and weather.

`worker.js` is built from `index.mjs` and the drawing code in `.github/scripts/lib`. After changing either, rebuild it and paste it again:

```
npx esbuild worker/index.mjs --bundle --format=esm --target=es2022 --minify --charset=utf8 --outfile=worker/worker.js
```
