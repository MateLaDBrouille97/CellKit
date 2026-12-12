import { useEffect } from 'react'
import { EN, MOTIFS_EN } from '@/i18n/en'
import { useLangue } from '@/lib/langue'

/**
 * Traduit l'interface en anglais sans toucher aux composants : il observe la page et remplace
 * les textes (et les attributs title, aria-label, placeholder, alt) qui ont une traduction.
 * Le texte français d'origine est gardé sur le nœud, pour revenir au français, et pour que
 * React puisse continuer à mettre la page à jour : un nouveau texte français est retraduit.
 */
type Noeud = Text & { __fr?: string; __en?: string }
type Porteur = Element & { __fr?: Record<string, string> }
const ATTRS = ['title', 'aria-label', 'placeholder', 'alt']
const IGNORE = new Set(['SCRIPT', 'STYLE', 'NOSCRIPT', 'TEXTAREA', 'CODE', 'PRE'])

const net = (s: string) => s.replace(/\s+/g, ' ').trim()
const nombre = /^[\d\s.,:%×+\-−–/≈~°µ]*$/

function traduireSeul(s: string): string | undefined {
  return EN[s] ?? EN[s.replace(/’/g, '\'')] ?? undefined
}
export function traduire(src: string): string | undefined {
  const s = net(src)
  if (!s || nombre.test(s)) return undefined
  const d = traduireSeul(s)
  if (d !== undefined) return d
  for (const [re, modele] of MOTIFS_EN) {
    const m = s.match(re)
    if (!m) continue
    const generique = modele === '$1: $2' || modele === '$1 · $2'
    let complet = true
    const parts = m.slice(1).map((g) => {
      if (nombre.test(g)) return g
      const t = traduireSeul(g) ?? traduire(g)
      if (t === undefined) complet = false
      return t ?? g
    })
    if (generique && !complet) continue
    return modele.replace(/\$(\d)/g, (_, k) => parts[+k - 1] ?? '')
  }
  return undefined
}

function texte(n: Noeud, en: boolean) {
  const v = n.data
  if (en) {
    if (n.__en !== undefined && v === n.__en) return // c'est notre propre traduction
    const t = traduire(v)
    if (t === undefined) { n.__fr = undefined; n.__en = undefined; return }
    const avant = v.match(/^\s*/)?.[0] ?? '', apres = v.match(/\s*$/)?.[0] ?? ''
    n.__fr = v; n.__en = avant + t + apres
    n.data = n.__en
  } else if (n.__fr !== undefined) {
    if (v === n.__en) n.data = n.__fr
    n.__fr = undefined; n.__en = undefined
  }
}

function attributs(e: Porteur, en: boolean) {
  for (const a of ATTRS) {
    const v = e.getAttribute(a)
    if (v === null) continue
    const fr = e.__fr?.[a]
    if (en) {
      if (fr !== undefined && v !== fr && v === traduire(fr)) continue
      const t = traduire(v)
      if (t === undefined) continue
      e.__fr = { ...(e.__fr ?? {}), [a]: v }
      e.setAttribute(a, t)
    } else if (fr !== undefined) {
      e.setAttribute(a, fr)
      delete e.__fr![a]
    }
  }
}

function parcourir(racine: Node, en: boolean) {
  if (racine.nodeType === Node.TEXT_NODE) { texte(racine as Noeud, en); return }
  if (racine.nodeType !== Node.ELEMENT_NODE) return
  const el = racine as Element
  if (IGNORE.has(el.tagName)) return
  attributs(el as Porteur, en)
  const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT, {
    acceptNode: (n) => (n.nodeType === Node.ELEMENT_NODE && IGNORE.has((n as Element).tagName) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT),
  })
  let n = w.nextNode()
  while (n) {
    if (n.nodeType === Node.TEXT_NODE) texte(n as Noeud, en)
    else attributs(n as Porteur, en)
    n = w.nextNode()
  }
}

export function Traducteur() {
  const l = useLangue()
  useEffect(() => {
    const en = l === 'en'
    parcourir(document.body, en)
    if (!en) return
    const obs = new MutationObserver((ms) => {
      for (const m of ms) {
        if (m.type === 'characterData') texte(m.target as Noeud, true)
        else if (m.type === 'attributes') attributs(m.target as Porteur, true)
        else m.addedNodes.forEach((n) => parcourir(n, true))
      }
    })
    obs.observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATTRS })
    return () => obs.disconnect()
  }, [l])
  return null
}
