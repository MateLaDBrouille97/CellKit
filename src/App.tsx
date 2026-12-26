import { Suspense, lazy } from 'react'
import { Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { Secours } from '@/components/Secours'
import { Layout } from '@/components/Layout'
import { TransitionLayer } from '@/components/Transition'
import { Mentions } from '@/pages/Mentions'
import { FondOrganisme } from '@/lib/teintes'
import { Traducteur } from '@/components/Traducteur'

// L'accueil est le corps entier : la descente commence par l'organisme.
// Les pages lourdes se chargent à la demande.
const Molecule = lazy(() => import('@/pages/Molecule').then((m) => ({ default: m.Molecule })))
const Workbench = lazy(() => import('@/pages/Workbench').then((m) => ({ default: m.Workbench })))
const ProteinLab = lazy(() => import('@/pages/ProteinLab').then((m) => ({ default: m.ProteinLab })))
const Neurone = lazy(() => import('@/pages/Neurone').then((m) => ({ default: m.Neurone })))
const Crispr = lazy(() => import('@/pages/Crispr').then((m) => ({ default: m.Crispr })))

// La descente d'échelle : organisme, puis cellule, puis processus.
const Livre = lazy(() => import('@/pages/Livre').then((m) => ({ default: m.Livre })))
const Organism = lazy(() => import('@/pages/Organism').then((m) => ({ default: m.Organism })))
const Division = lazy(() => import('@/pages/Division').then((m) => ({ default: m.Division })))
const Developpement = lazy(() => import('@/pages/Developpement').then((m) => ({ default: m.Developpement })))
const Organ = lazy(() => import('@/pages/Organ').then((m) => ({ default: m.Organ })))
const Tissue = lazy(() => import('@/pages/Tissue').then((m) => ({ default: m.Tissue })))
const Cortex = lazy(() => import('@/pages/Cortex').then((m) => ({ default: m.Cortex })))
const Neurones = lazy(() => import('@/pages/Neurones').then((m) => ({ default: m.Neurones })))
const Fonction = lazy(() => import('@/pages/Fonction').then((m) => ({ default: m.Fonction })))
const CellLevel = lazy(() => import('@/pages/CellLevel').then((m) => ({ default: m.CellLevel })))

// Les méthodes : l'autre entrée de l'application, à côté de la descente.
const Methods = lazy(() => import('@/pages/Methods').then((m) => ({ default: m.Methods })))
const MethodPage = lazy(() => import('@/pages/MethodPage').then((m) => ({ default: m.MethodPage })))
// Les planches reproduction : on y arrive depuis les gonades et la fleur.
const Planche = lazy(() => import('@/pages/Planche').then((m) => ({ default: m.Planche })))
const Pathologie = lazy(() => import('@/pages/Pathologie').then((m) => ({ default: m.Pathologie })))

// Les six pages d'archétype B et les trois d'archétype C partagent chacune un
// composant, donc un seul morceau par archétype.
const B = {
  Mitochondrie: lazy(() => import('@/pages/KitB').then((m) => ({ default: m.Mitochondrie }))),
  Chloroplaste: lazy(() => import('@/pages/KitB').then((m) => ({ default: m.Chloroplaste }))),
  Membrane: lazy(() => import('@/pages/KitB').then((m) => ({ default: m.Membrane }))),
  Bacterie: lazy(() => import('@/pages/KitB').then((m) => ({ default: m.Bacterie }))),
  Chromosome: lazy(() => import('@/pages/KitB').then((m) => ({ default: m.Chromosome }))),
  Petase: lazy(() => import('@/pages/KitB').then((m) => ({ default: m.Petase }))),
}

const C = {
  Insuline: lazy(() => import('@/pages/KitC').then((m) => ({ default: m.Insuline }))),
  Anticorps: lazy(() => import('@/pages/KitC').then((m) => ({ default: m.Anticorps }))),
  Virus: lazy(() => import('@/pages/KitC').then((m) => ({ default: m.Virus }))),
}

function PageFallback() {
  return (
    <div className="px-8 py-10">
      <span className="label animate-pulse">Chargement…</span>
    </div>
  )
}

export default function App() {
  const { pathname } = useLocation()
  return (
    <Secours lieu={pathname}>
    <Suspense fallback={<PageFallback />}>
      <Routes>
        {/* Les pages V3 occupent tout le cadre et portent leur propre en-tête :
            les faire passer par Layout en afficherait deux. */}
        <Route path="/" element={<Livre />} />
        <Route path="/organisme" element={<Organism />} />
        <Route path="/organe/:key" element={<Organ />} />
        <Route path="/tissu/:key" element={<Tissue />} />
        <Route path="/cortex" element={<Cortex />} />
        <Route path="/neurones" element={<Neurones />} />
        <Route path="/fonction/:key" element={<Fonction />} />
        <Route path="/cellule" element={<CellLevel />} />
        <Route path="/division" element={<Division />} />
        <Route path="/developpement" element={<Developpement />} />
        <Route path="/methodes" element={<Methods />} />
        <Route path="/mentions" element={<Mentions />} />
        <Route path="/methode/:key" element={<MethodPage />} />
        {/* l'endométriose a sa page de pathologie ; l'ancienne planche reprenait la scène du cycle */}
        <Route path="/planche/endometriose" element={<Navigate to="/pathologie/gonades/0" replace />} />
        <Route path="/planche/:id" element={<Planche />} />
        <Route path="/pathologie/:organe/:n" element={<Pathologie />} />
        <Route path="/molecule" element={<Molecule />} />
        {/* le catalogue a été réparti dans la descente : son adresse mène au niveau Molécule */}
        <Route path="/catalogue" element={<Navigate to="/molecule" replace />} />
        <Route path="/chromosome" element={<Navigate to="/molecule?niveau=4" replace />} />
        <Route path="/etabli" element={<Navigate to="/demonter" replace />} />
        <Route path="/" element={<Layout />}>
          <Route path="demonter" element={<Workbench />} />
          <Route path="neurone" element={<Neurone />} />
          <Route path="mitochondrie" element={<B.Mitochondrie />} />
          <Route path="chloroplaste" element={<B.Chloroplaste />} />
          <Route path="membrane" element={<B.Membrane />} />
          <Route path="insuline" element={<C.Insuline />} />
          <Route path="anticorps" element={<C.Anticorps />} />
          <Route path="petase" element={<B.Petase />} />
          <Route path="crispr" element={<Crispr />} />
          <Route path="virus" element={<C.Virus />} />
          <Route path="bacterie" element={<B.Bacterie />} />
          <Route path="proteines" element={<ProteinLab />} />
          {/* L'ancienne adresse de l'établi reste valable. */}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
      <TransitionLayer />
      <Traducteur />
      <FondOrganisme />
    </Suspense>
    </Secours>
  )
}
