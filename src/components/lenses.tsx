import { useMemo } from 'react'
import { useGLTF } from '@react-three/drei'
import { Box3, Group, Vector3 } from 'three'
import type { LensContent } from '@/components/HoverLens'
import { LiveCell, LiveTissue } from '@/components/Live'
import {
  CELL_DIR, CELL_ELEMENTS, CELL_FRAME, CELLS, thumbTissue, type CellElement, type CellType, type Tissue,
} from '@/lib/descent'

/** Les contenus de loupe, un par niveau : ce qu'il y a juste en dessous. */

export function tissueLens(t: Tissue, hint = 'Clique pour descendre au tissu ↓'): LensContent {
  return {
    key: 'tissu-' + t.key,
    title: t.name,
    sub: `${t.size} · ${t.division === 'meiose' ? 'méiose' : t.division === 'scission' ? 'scission binaire' : t.division ? 'mitose' : 'ne se divise pas'}`,
    hint,
    fit: true,
    scene: t.model ? <LiveTissue key={t.key} tissue={t} arrows={false} /> : undefined,
    img: t.model ? undefined : thumbTissue(t.key),
  }
}

const ALL = (type: CellType) => [...CELL_FRAME[type], ...CELL_ELEMENTS[type].map((e) => e.file)]
const veil = (type: CellType) => (f: string) => type === 'vegetale' && f === 'membrane'

export function cellLens(type: CellType, hint = 'Clique pour descendre à la cellule ↓'): LensContent {
  return {
    key: 'cellule-' + type,
    title: CELLS[type].label,
    sub: `≈ ${CELLS[type].size} · ${CELLS[type].title.toLowerCase()}`,
    hint,
    fit: true,
    scene: <LiveCell key={type} type={type} files={ALL(type)} dir={CELL_DIR[type]} dimmed={veil(type)} />,
  }
}

function Molecule({ url }: { url: string }) {
  const { scene } = useGLTF(url)
  const g = useMemo(() => {
    const c = scene.clone(true)
    const box = new Box3().setFromObject(c)
    const d = box.getSize(new Vector3())
    c.position.copy(box.getCenter(new Vector3())).multiplyScalar(-1)
    const w = new Group()
    w.add(c)
    w.scale.setScalar(6 / Math.max(d.x, d.y, d.z, 1e-6))
    return w
  }, [scene])
  return <primitive object={g} />
}

export function moleculeLens(el: CellElement): LensContent {
  return {
    key: 'mol-' + el.key + el.file,
    title: el.molecule ? el.molecule.label : el.label,
    sub: el.molecule ? `dans : ${el.label.toLowerCase()}` : 'niveau moléculaire',
    hint: el.molecule ? 'Clique pour l’établi moléculaire ↓' : undefined,
    fit: true,
    scene: el.molecule ? <Molecule key={el.molecule.url} url={el.molecule.url} /> : undefined,
  }
}
