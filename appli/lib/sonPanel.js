import React, { useState, useEffect, useRef } from 'react'
import { useTheme } from './themeContext'

const SON_WEBLINK = { son_boost: 1, son_micro: 4, son_sortie: 22, gainRx: 0, gainTx: 0 }

const signe = v => (v > 0 ? '+' : '') + v
const dbBoost = n => (Number(n) ? 21 + 3 * Number(n) : 0)
const dbMicro = n => -4.5 + 1.5 * Number(n)
const dbSortie = n => (Number(n) - 31) * 1.5
const nombre = v => Number(v) || 0

export default function SonPanel({ valeurs, changer, mobile }) {
  const { theme } = useTheme()
  const [ouvert, setOuvert] = useState(false)
  const [mixeur, setMixeur] = useState(true)
  const [sature, setSature] = useState(false)
  const attente = useRef(null)
  const derniers = useRef(valeurs)
  derniers.current = valeurs

  useEffect(() => {
    let fini = false
    const lire = () => {
      window.fetch('/api/son', { cache: 'no-store' })
        .then(r => r.json())
        .then(s => {
          if (fini) return
          setMixeur(!!s.mixeur)
          setSature(!!s.sature)
          const v = derniers.current
          if (s.actuel && (v.son_boost === undefined || v.son_micro === undefined || v.son_sortie === undefined)) {
            changer({ son_boost: s.actuel.boost, son_micro: s.actuel.micro, son_sortie: s.actuel.sortie })
          }
        })
        .catch(() => {})
    }
    lire()
    const t = setInterval(() => { if (!document.hidden) lire() }, 3000)
    return () => { fini = true; clearInterval(t); clearTimeout(attente.current) }
  }, [])

  const envoyer = v => {
    clearTimeout(attente.current)
    attente.current = setTimeout(() => {
      window.fetch('/api/son', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ boost: nombre(v.son_boost), micro: nombre(v.son_micro), sortie: nombre(v.son_sortie) }),
      }).catch(() => {})
    }, 160)
  }

  const mixer = (nom, valeur) => {
    const v = { ...derniers.current, [nom]: Number(valeur) }
    changer({ [nom]: Number(valeur) })
    envoyer(v)
  }

  const valeursWebLink = () => {
    changer(SON_WEBLINK)
    envoyer(SON_WEBLINK)
  }

  const boost = nombre(valeurs.son_boost)
  const micro = nombre(valeurs.son_micro)
  const sortie = nombre(valeurs.son_sortie)
  const gainRx = nombre(valeurs.gainRx)
  const gainTx = nombre(valeurs.gainTx)
  const remplissage = (v, min, max) => ({ '--p': `${((v - min) / (max - min)) * 100}%` })

  return (
    <>
      <div className={`titreSon ${mobile ? 'mobile' : ''}`}>
        Son
        <button type="button" className="boutonSon" onClick={() => setOuvert(!ouvert)}>{ouvert ? 'Masquer' : 'Afficher'}</button>
      </div>

      {sature && <p className="sature">Entrée saturée</p>}

      {ouvert && (
        <div className="blocSon">
          <div className="colonnes">
            <div className="colonne">
              <div className="sous">Entrée</div>
              <label className="reglage"><span>Mic Boost <b>{dbBoost(boost)} dB</b></span>
                <input type="range" min="0" max="7" step="1" disabled={!mixeur} style={remplissage(boost, 0, 7)} value={boost} onChange={e => mixer('son_boost', e.target.value)} />
              </label>
              <label className="reglage"><span>Micro <b>{signe(dbMicro(micro))} dB</b></span>
                <input type="range" min="0" max="7" step="1" disabled={!mixeur} style={remplissage(micro, 0, 7)} value={micro} onChange={e => mixer('son_micro', e.target.value)} />
              </label>
              <label className="reglage"><span>WebLink Rx <b>{signe(gainRx)} dB</b></span>
                <input type="range" min="-20" max="20" step="2" style={remplissage(gainRx, -20, 20)} value={gainRx} onChange={e => changer({ gainRx: Number(e.target.value) })} />
              </label>
            </div>
            <div className="colonne">
              <div className="sous">Sortie</div>
              <label className="reglage"><span>Line Out <b>{signe(dbSortie(sortie))} dB</b></span>
                <input type="range" min="0" max="31" step="1" disabled={!mixeur} style={remplissage(sortie, 0, 31)} value={sortie} onChange={e => mixer('son_sortie', e.target.value)} />
              </label>
              <label className="reglage"><span>WebLink Tx <b>{signe(gainTx)} dB</b></span>
                <input type="range" min="-20" max="20" step="2" style={remplissage(gainTx, -20, 20)} value={gainTx} onChange={e => changer({ gainTx: Number(e.target.value) })} />
              </label>
              <div className="centre">
                <button type="button" className="boutonSon" onClick={valeursWebLink}>Valeurs WebLink</button>
              </div>
            </div>
          </div>
          {!mixeur && <p className="aide">arte son non détectée, réglages mixeur indisponibles</p>}
        </div>
      )}

<style jsx>{`

.titreSon { font-size: 18.8px; font-weight: 500; color: ${theme.accentRed}; margin: 20px 0 0; text-align: center; position: relative; }

.titreSon.mobile { margin: 20px auto 10px; width: 80%; }

.titreSon .boutonSon { position: absolute; right: 28px; top: 50%; transform: translateY(-50%); }

.titreSon.mobile .boutonSon { right: -28px; }

.boutonSon { background: rgba(74,222,128,0.2); border: 0.6px solid #4ade80; border-radius: 6px; color: ${theme.textSecondary}; cursor: pointer; font-size: 12px; font-weight: 400; padding: 0 8px; transition: all 0.14s; }

.boutonSon:hover { background: #4ade80; color: white; }

.sature { margin: 4px 0 0; color: #d9534f; font-weight: 600; text-align: center; font-size: 14.8px; }

.blocSon { background: ${theme.cardBg}; border: 0.6px solid ${theme.cardBorder}; border-radius: 14px; padding: 14px; text-align: center; margin-bottom: 14px; }

.colonnes { display: flex; gap: 18px; align-items: flex-start; }

.colonne { flex: 1; display: flex; flex-direction: column; gap: 8px; }

.sous { font-size: 14.8px; color: ${theme.textSecondary}; }

.reglage { display: flex; flex-direction: column; gap: 4px; font-size: 14.8px; color: ${theme.textPrimary}; white-space: nowrap; }

.reglage b { color: #4ade80; font-weight: 600; }

.reglage input[type=range] { -webkit-appearance: none; appearance: none; width: 100%; height: 4px; border-radius: 6px; background: linear-gradient(to right, #4ade80 var(--p), ${theme.isDark ? 'white' : '#aaaaaa'} var(--p)); outline: none; cursor: pointer; margin: 6px 0; }

.reglage input[type=range]:disabled { opacity: 0.4; cursor: not-allowed; }

.reglage input[type=range]::-webkit-slider-thumb { -webkit-appearance: none; appearance: none; width: 14px; height: 14px; border-radius: 50%; background-color: #4ade80; cursor: pointer; border: none; }

.reglage input[type=range]::-moz-range-thumb { width: 14px; height: 14px; border-radius: 50%; background-color: #4ade80; cursor: pointer; border: none; }

.centre { display: flex; justify-content: center; margin-top: 6px; }

.aide { margin: 10px 0 0; font-size: 12.8px; color: ${theme.textSecondary}; }

`}</style>
    </>
  )
}