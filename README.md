# NSFW API

A small image moderation API that runs on Vercel. It uses the [NSFWJS](https://github.com/infinitered/nsfwjs) model (MobileNetV2, mid size), so there is no outside AI service and nothing to pay for a key. You make your own key and only people who have it can call the API.

## Deploy

1. Import this repo in Vercel.
2. Make a key: `node scripts/new-key.js`
3. In the Vercel project, open Settings, then Environment Variables, and add `API_KEY` with that value. Redeploy.

Without `API_KEY` the check endpoint refuses every request. Never commit the key.

`NSFW_THRESHOLD` is optional (default `0.7`). Lower blocks more, higher blocks less.

## Use

`GET /` tells you whether the key is configured.

`POST /check` with the image as the body (JPEG, PNG, WebP or GIF, up to 4 MB):

```
curl -X POST https://YOUR-PROJECT.vercel.app/check \
  -H "x-api-key: YOUR_KEY" \
  --data-binary @photo.jpg
```

A multipart form with a `file` field works too:

```
curl -X POST https://YOUR-PROJECT.vercel.app/check \
  -H "x-api-key: YOUR_KEY" \
  -F "file=@photo.jpg"
```

Reply:

```json
{
  "nsfw": false,
  "label": "neutral",
  "sfw_score": 0.98,
  "nsfw_score": 0.02,
  "scores": { "drawing": 0.0, "hentai": 0.0, "neutral": 0.97, "porn": 0.02, "sexy": 0.01 },
  "inference_ms": 90
}
```

`nsfw_score` is porn plus hentai. `sexy` is reported but does not block on its own.

## Good to know

- No classifier is perfect. NSFWJS reports about 93% accuracy for this model, so expect some misses and some false alarms.
- Images are checked in memory and not saved.
- The first request after a quiet period is slower because the model has to load.
- GIFs are checked on the first frame only.

## Local

```
npm install
npm test
API_KEY=some-long-random-text node server.js
```
