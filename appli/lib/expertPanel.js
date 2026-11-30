import React, { useState, useEffect } from 'react'
import ReactDOM from 'react-dom'
import { Notif } from './notif'
import { useTheme } from './themeContext'

export default function ExpertPanel() {
  const { theme } = useTheme()
  const [ouvert, setOuvert] = useState(false)
  const [fichiers, setFichiers] = useState([])
  const [choix, setChoix] = useState('svxlink')
  const [brouillons, setBrouillons] = useState({})
  const [occupe, setOccupe] = useState(false)
  const [erreur, setErreur] = useState('')

  const recevoir = liste => {
    setFichiers(liste)
    setBrouillons(Object.fromEntries(liste.map(f => [f.id, f.texte])))
  }

  useEffect(() => {
    if (!ouvert) return
    setErreur('')
    window.fetch('/api/expert', { cache: 'no-store' })
      .then(r => r.json())
      .then(r => recevoir(r.fichiers || []))
      .catch(() => setErreur('Lecture fichiers impossible'))
  }, [ouvert])

  const fichier = fichiers.find(f => f.id === choix) || fichiers[0]
  const texte = fichier ? (brouillons[fichier.id] ?? fichier.texte) : ''
  const modifie = !!fichier && texte !== fichier.texte
  const autresModifies = fichiers.some(f => f !== fichier && brouillons[f.id] !== f.texte)

  const fermer = () => {
    if (occupe) return
    setOuvert(false)
  }

  const appliquer = async () => {
    if (!fichier) return
    setOccupe(true)
    setErreur('')
    try {
      const r = await window.fetch('/api/expert', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: fichier.id, texte }) })
      const corps = await r.json().catch(() => ({}))
      if (!r.ok) throw new Error(corps.error || 'Enregistrement impossible')
      const garder = brouillons
      recevoir(corps.fichiers || [])
      setBrouillons(b => ({ ...b, ...Object.fromEntries(Object.entries(garder).filter(([id]) => id !== fichier.id)) }))
      Notif.info('Réglages expert appliqués, WebLink redémarré')
    } catch (e) {
      setErreur(e.message)
    }
    setOccupe(false)
  }

  return (
    <>
      <button type="button" onClick={() => setOuvert(true)} className="expertBtn">Expert</button>

      {ouvert && ReactDOM.createPortal(
        <div className="expertPopup">
          <div className="expertContent">
            <div className="expertHeader">
              <span className="expertTitle">WebLink — Expert</span>
              <select className="expertSelect" value={fichier ? fichier.id : ''} disabled={occupe} onChange={e => { setChoix(e.target.value); setErreur('') }}>
                {fichiers.map(f => <option key={f.id} value={f.id}>{f.nom}{brouillons[f.id] !== f.texte ? ' *' : ''}</option>)}
              </select>
              <button type="button" onClick={fermer} className="closeBtn" aria-label="Fermer">✕</button>
            </div>

            {fichier && <div className="chemin">{fichier.chemin}</div>}

            <textarea value={texte} spellCheck="false" disabled={!fichier || occupe} onChange={e => { const v = e.target.value; setBrouillons(b => ({ ...b, [fichier.id]: v })) }} />

            {erreur && <p className="note erreur">{erreur}</p>}
            {autresModifies && <p className="note">Un autre fichier a des modifications non appliquées ( marqué d&apos;une * )</p>}

            <div className="boutons">
              {modifie && <button type="button" className="bouton" disabled={occupe} onClick={() => setBrouillons(b => ({ ...b, [fichier.id]: fichier.texte }))}>Annuler</button>}
              <button type="button" className="bouton vert" disabled={occupe || !modifie} onClick={appliquer}>{occupe ? 'Redémarrage WebLink ..' : 'Appliquer'}</button>
            </div>
          </div>
        </div>
      , document.body)}

<style jsx>{`

.expertBtn { position: fixed; top: 0; right: calc(22% + 118px); z-index: 999; background: ${theme.moduleBg}; color: ${theme.textPrimary}; border: 1px solid #4ade80; border-top-color: transparent; border-radius: 0 0 10px 10px; cursor: pointer; padding: 2px 8px; font-size: 14.8px; transition: all 0.14s; }

.expertBtn:hover { background: #4ade80; color: white; }

.expertPopup { position: fixed; inset: 0; background-color: rgba(0, 0, 0, 0.12); display: flex; justify-content: center; align-items: center; z-index: 2000; backdrop-filter: blur(2.8px); }

.expertContent { background-color: ${theme.moduleBg}; padding: 10px 14px 14px; border-radius: 22px; box-shadow: 0 0 60px rgba(255, 255, 255, 0.28); width: min(762px, 92vw); box-sizing: border-box; }

.expertHeader { display: flex; align-items: center; gap: 10px; margin-bottom: 8px; }

.expertTitle { font-family: monospace; color: ${theme.textPrimary}; font-size: 16px; margin-left: 4px; cursor: default; white-space: nowrap; }

.expertSelect { background: ${theme.cardBg}; border: 0.6px solid ${theme.cardBorder}; border-radius: 8px; color: ${theme.textPrimary}; font-size: 14.8px; outline: none; text-align-last: center; height: 22px; cursor: pointer; appearance: none; padding: 0 8px; margin: 0 0 0 auto; width: 222px; }

.expertSelect:focus { border-color: #4ade80; }

.expertSelect:hover { background: ${theme.hoverBg}; }

.expertSelect option { background: ${theme.moduleBg}; color: ${theme.textPrimary}; }

.closeBtn { background: none; border: none; color: #4ade80; font-size: 14px; cursor: pointer; padding: 0 4px; border-radius: 8px; transition: background 0.14s; margin-left: 40px; }

.closeBtn:hover { background: ${theme.cardBorder}; }

.note { margin: 0 4px 8px; font-size: 12.8px; line-height: 1.4; color: ${theme.textSecondary}; text-align: center; }

.erreur { color: #d9534f; font-weight: 600; margin-top: 8px; }

.chemin { font-family: monospace; font-size: 12.4px; color: #4ade80; margin: 0 0 4px 6px; }

textarea { width: 100%; height: min(422px, 56vh); box-sizing: border-box; padding: 10px; border-radius: 16px; border: 0.6px solid ${theme.cardBorder}; background: rgba(0, 0, 0, 0.4); color: #eeeeee; font-family: ui-monospace, Menlo, monospace; font-size: 13px; line-height: 1.4; resize: vertical; outline: none; }

textarea:focus { border-color: #4ade80; }

.boutons { display: flex; justify-content: center; gap: 10px; margin-top: 10px; }

.bouton { background: ${theme.cardBg}; border: 0.6px solid ${theme.cardBorder}; border-radius: 8px; color: ${theme.textPrimary}; cursor: pointer; font-size: 14.8px; padding: 0 8px; height: 26px; transition: all 0.14s; }

.bouton:hover:not(:disabled) { background: ${theme.hoverBg}; }

.bouton.vert { background: rgba(74,222,128,0.2); border-color: #4ade80; }

.bouton.vert:hover:not(:disabled) { background: #4ade80; color: white; }

.bouton:disabled { opacity: 0.5; cursor: default; }

@media (max-width: 600px) {
  .expertBtn { right: calc(50% + 52px); }
  .expertTitle { display: none; }
  .closeBtn { margin-left: 8px; }
}

`}</style>
    </>
  )
}