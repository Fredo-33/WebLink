const fs = require('fs')
const path = require('path')
const { execFile } = require('child_process')
const { dir } = require('../config')

const FICHIERS = [
  { id: 'svxlink', nom: 'Configuration principale', chemin: 'svxlink.cfg' },
  { id: 'metar', nom: 'Module Metar', chemin: 'svxlink.d/ModuleMetarInfo.conf' },
  { id: 'propagation', nom: 'Module Propagation', chemin: 'svxlink.d/ModulePropagationMonitor.conf' },
  { id: 'parrot', nom: 'Module Perroquet', chemin: 'svxlink.d/ModuleParrot.conf' },
  { id: 'dtmfrepeater', nom: 'Module Dtmf Repeater', chemin: 'svxlink.d/ModuleDtmfRepeater.conf' },
]

const TAILLE_MAX = 32 << 10
const LOG = '/tmp/svxlink.log'
const reSection = /^\[([A-Za-z0-9_]{1,40})\]$/
const reCle = /^[A-Z0-9_]{1,40}\s*=/

let occupe = false

const fichier = id => FICHIERS.find(f => f.id === id)
const cheminComplet = f => path.join(dir, f.chemin)
const attendre = ms => new Promise(r => setTimeout(r, ms))

function verifier(f, texte) {
  if (texte.length > TAILLE_MAX) return 'Fichier trop long'
  const sections = []
  const lignes = texte.split('\n')
  for (let i = 0; i < lignes.length; i++) {
    const l = lignes[i].trim()
    if (!l || l.startsWith('#') || l.startsWith(';')) continue
    const m = l.match(reSection)
    if (m) { sections.push(m[1]); continue }
    if (!reCle.test(l)) return `Ligne ${i + 1} incomprise : ${l}`
    if (!sections.length) return `Ligne ${i + 1} : indiquer section, exemple [Rx1]`
  }
  if (f.id === 'svxlink') {
    if (!sections.includes('GLOBAL')) return 'Section [GLOBAL] obligatoire'
    if (sections[sections.length - 1] !== 'ReflectorLogic') return 'Section [ReflectorLogic] en dernière'
  }
  return ''
}

function svxlinkTourne() {
  return new Promise(resolve => execFile('pgrep', ['-x', 'svxlink'], err => resolve(!err)))
}

function erreursJournal() {
  try {
    const lignes = fs.readFileSync(LOG, 'utf8').split('\n').filter(l => /error|erreur/i.test(l))
    return lignes.slice(-2).map(l => l.trim()).join(' / ')
  } catch {
    return ''
  }
}

async function lister() {
  const out = []
  for (const f of FICHIERS) {
    try {
      out.push({ id: f.id, nom: f.nom, chemin: cheminComplet(f), texte: await fs.promises.readFile(cheminComplet(f), 'utf8') })
    } catch {}
  }
  return out
}

async function enregistrer(id, brut, redemarrer) {
  const f = fichier(id)
  if (!f) throw new Error('Fichier non autorisé')
  if (occupe) throw new Error('Enregistrement déjà en cours')
  const texte = String(brut || '').replace(/\r\n/g, '\n').replace(/\s*$/, '\n')
  const erreur = verifier(f, texte)
  if (erreur) throw new Error(erreur)
  occupe = true
  try {
    const chemin = cheminComplet(f)
    const ancien = await fs.promises.readFile(chemin, 'utf8')
    if (ancien === texte) return
    await fs.promises.writeFile(chemin, texte)
    await redemarrer().catch(() => {})
    await attendre(3200)
    if (await svxlinkTourne()) return
    const journal = erreursJournal()
    await fs.promises.writeFile(chemin, ancien)
    await redemarrer().catch(() => {})
    throw new Error('Réglages refusé .. Annulation !!' + (journal ? ' : ' + journal : ''))
  } finally {
    execFile('sync', () => {})
    occupe = false
  }
}

function routes(server, redemarrer) {
  server.get('/api/expert', async (req, res) => {
    res.json({ fichiers: await lister() })
  })

  server.post('/api/expert', async (req, res) => {
    const b = req.body && typeof req.body === 'object' ? req.body : {}
    try {
      await enregistrer(b.id, b.texte, redemarrer)
      res.json({ fichiers: await lister() })
    } catch (err) {
      res.status(422).json({ error: err.message })
    }
  })
}

module.exports = { routes }