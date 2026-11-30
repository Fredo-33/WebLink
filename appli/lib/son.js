const fs = require('fs')
const { execFile } = require('child_process')
const config = require('./config')

const SON_WEBLINK = { boost: 1, micro: 4, sortie: 22 }
const LOG = '/tmp/svxlink.log'
const DUREE_SATURATION = 8000

let lu = 0
let pret = false
let saturation = 0

const reValeur = /(?:Playback|Capture|Mono:)\s*(\d+)\s*\[/

function amixer(args) {
  return new Promise(resolve => {
    execFile('amixer', ['-c', '0', ...args], { timeout: 4000 }, (err, stdout) => resolve(err ? null : stdout))
  })
}

async function controle(nom) {
  const out = await amixer(['sget', nom])
  const m = out && out.match(reValeur)
  return m ? Number(m[1]) : null
}

async function lire() {
  const [boost, micro, sortie] = await Promise.all([controle('Mic1 Boost'), controle('ADC Gain'), controle('Line Out')])
  if (boost === null || micro === null || sortie === null) return null
  return { boost, micro, sortie }
}

const borner = (v, min, max) => Math.min(max, Math.max(min, Math.round(Number(v) || 0)))

async function appliquer(s) {
  const reglages = [
    ['Line Out Source', 'Mono Differential'],
    ['Line Out', String(borner(s.sortie, 0, 31)), 'unmute'],
    ['Line In', '0', 'mute', 'nocap'],
    ['Mic1', '0', 'mute', 'cap'],
    ['Mic1 Boost', String(borner(s.boost, 0, 7))],
    ['ADC Gain', String(borner(s.micro, 0, 7))],
  ]
  let refus = 0
  for (const r of reglages) {
    if ((await amixer(['-q', 'sset', ...r])) === null) refus++
  }
  await new Promise(resolve => execFile('alsactl', ['store'], { timeout: 4000 }, () => resolve()))
  if (refus === reglages.length) throw new Error('Mixeur indisponible')
}

function sature() {
  try {
    const taille = fs.statSync(LOG).size
    if (taille < lu) lu = 0
    if (taille > lu) {
      const debut = Math.max(lu, taille - 65536)
      const buf = Buffer.alloc(taille - debut)
      const fd = fs.openSync(LOG, 'r')
      fs.readSync(fd, buf, 0, buf.length, debut)
      fs.closeSync(fd)
      if (pret && buf.toString().includes('Distortion detected')) saturation = Date.now()
      lu = taille
    }
    pret = true
  } catch {}
  return Date.now() - saturation < DUREE_SATURATION
}

async function demarrer() {
  try {
    const c = await config.get()
    if (c.son_boost === undefined || c.son_micro === undefined || c.son_sortie === undefined) return
    await appliquer({ boost: c.son_boost, micro: c.son_micro, sortie: c.son_sortie })
  } catch (err) {
    console.error('Réglages son non appliqués', err && err.message)
  }
}

function routes(server) {
  server.get('/api/son', async (req, res) => {
    const actuel = await lire()
    res.json({ mixeur: !!actuel, actuel, webLink: SON_WEBLINK, sature: sature() })
  })

  server.post('/api/son', async (req, res) => {
    const b = req.body && typeof req.body === 'object' ? req.body : {}
    const s = { boost: borner(b.boost, 0, 7), micro: borner(b.micro, 0, 7), sortie: borner(b.sortie, 0, 31) }
    try {
      await appliquer(s)
      await config.patch({ son_boost: s.boost, son_micro: s.micro, son_sortie: s.sortie })
      res.json({ mixeur: true, actuel: await lire() })
    } catch (err) {
      res.status(409).json({ error: err.message })
    }
  })
}

module.exports = { routes, demarrer, SON_WEBLINK }