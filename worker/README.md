# The live room

This worker draws the room on the profile at the moment somebody opens it, with the time and weather in Dubai. It runs on a free Cloudflare account and needs no keys or settings.

## From this repo (updates itself)

1. In the Cloudflare dashboard open Workers & Pages, choose Create application and import the `aijacob/aijacob` repository.
2. Keep the name `harbour-office` and the suggested settings, and deploy. `wrangler.jsonc` in the root holds everything it needs.
3. Open `/health` on the Worker's address. It answers with the current time and weather.

## By hand

Create a Worker named `harbour-office`, choose Edit code, replace everything with the contents of `worker.js` and deploy. After changing `index.mjs` or the drawing code in `.github/scripts/lib`, rebuild the file and paste it again:

```
npx esbuild worker/index.mjs --bundle --format=esm --target=es2022 --minify --charset=utf8 --outfile=worker/worker.js
```
