import express from 'express'
import { fetchAll } from './fetcher.js'

const app = express()
const PORT = process.env.PORT || 3000
const MAX_AGE = 10 * 60_000

app.use(express.json())

let cache = null
let pending = null

// En ligne, ce rôle est tenu par build-data.js (GitHub Pages ne fait pas tourner Express).
app.get('/api/matches', async (req, res) => {
  if (!cache || Date.now() - Date.parse(cache.generatedAt) > MAX_AGE) {
    pending ??= fetchAll({ previous: cache }).finally(() => { pending = null })
    cache = await pending
  }
  res.json(cache)
})

app.listen(PORT, () => {
  console.log(`Serveur lancé sur http://localhost:${PORT}`)
})
