import type { CPage } from '@/lib/archetypeC'

const GREEN = '#1F5C4A'
const AMBER = '#A8761F'
const RED = '#D4542A'

/** Deux mutations de l'épitope suffisent à faire décrocher un anticorps mûr. */
export const anticorps: CPage = {
  id: 'anticorps',
  lede: "Ajuste les boucles du site de liaison, présente l'anticorps à sa cible, recommence. C'est la maturation d'affinité.",
  fitLabel: 'Correspondance des surfaces',
  probeName: 'paratope',
  targetName: 'épitope',
  threshold: 45,
  defaults: [0, 0, 0],
  groups: [
    {
      label: 'Cible présentée',
      options: [
        { label: "Forme d'origine", score: 95, color: GREEN },
        { label: 'Variant à deux mutations', score: 55, color: AMBER },
        { label: 'Protéine sans rapport', score: 8, color: RED },
      ],
    },
    {
      label: 'Maturation des boucles',
      options: [
        { label: 'Aboutie, après sélection', score: 92, color: GREEN },
        { label: 'Intermédiaire', score: 68, color: AMBER },
        { label: 'Précoce, premiers jours', score: 40, color: RED },
      ],
    },
    {
      label: 'Fragment constant',
      options: [
        { label: 'Intact', score: 90, color: GREEN },
        { label: 'Retiré, bras seuls', score: 78, color: AMBER },
      ],
    },
  ],
  sceneTag: (v) =>
    v.c[0] === 2
      ? 'Aucune complémentarité de forme'
      : v.c[0] === 1
        ? "Épitope modifié : l'accroche glisse"
        : v.c[1] === 2
          ? 'Boucles encore peu ajustées'
          : 'Paratope face à son épitope',
  verdict: (v) =>
    v.c[0] === 2 ? 'Aucune reconnaissance' : v.aff >= 70 ? 'Liaison solide' : 'Liaison fragile',
  reading: (v) =>
    v.c[0] === 2
      ? "Les deux surfaces n'ont rien en commun : l'anticorps ne se fixe pas du tout. C'est la spécificité — un anticorps ne reconnaît qu'une forme."
      : v.c[0] === 1 && v.c[1] === 0
        ? "L'épitope a changé de deux acides aminés et l'affinité s'effondre malgré des boucles parfaitement mûries. Un anticorps peut devenir inutile sans que rien ne change de son côté."
        : v.c[1] === 2
          ? "Boucles des premiers jours : l'anticorps reconnaît sa cible, mais mollement. Repasse en maturation aboutie et compare."
          : v.c[2] === 1
            ? "Sans fragment constant, les bras reconnaissent toujours la cible, mais plus rien n'appelle les macrophages ni le complément : la liaison seule ne suffit pas à agir."
            : "Change la cible, puis le degré de maturation, et regarde laquelle des deux fait le plus chuter l'affinité.",
  probes: [
    { text: 'Une cible sans rapport donne une affinité quasi nulle.', done: (v) => v.c[0] === 2 },
    {
      text: "Deux mutations de l'épitope suffisent à faire décrocher un anticorps mûr.",
      done: (v) => v.c[0] === 1 && v.c[1] === 0,
    },
    { text: 'Des boucles précoces reconnaissent, mais mal.', done: (v) => v.c[1] === 2 },
    {
      text: "Retirer le fragment constant garde la liaison et perd l'effet.",
      done: (v) => v.c[2] === 1,
    },
  ],
  caveat:
    "Dans les centres germinatifs, des cycles de mutation puis de sélection affinent les boucles du site de liaison. C'est ce que tu refais à la main ici.",
}

/** C'est la serrure qui décide, pas la clé : le récepteur de la cellule
 *  détermine ce qu'un virus peut infecter. */
export const virus: CPage = {
  id: 'virus',
  lede: "Change la serrure plutôt que la clé : c'est le récepteur de la cellule qui décide de ce qu'un virus peut infecter.",
  fitLabel: 'Spicule contre récepteur',
  probeName: 'spicule',
  targetName: 'récepteur',
  threshold: 45,
  defaults: [0, 0, 0],
  groups: [
    {
      label: 'Cellule présentée',
      options: [
        { label: 'Porte le bon récepteur', score: 94, color: GREEN },
        { label: "Récepteur d'une autre espèce", score: 42, color: AMBER },
        { label: 'Aucun récepteur compatible', score: 6, color: RED },
      ],
    },
    {
      label: "Immunité de l'hôte",
      options: [
        { label: 'Aucune', score: 95, color: GREEN },
        { label: 'Anticorps en circulation', score: 35, color: AMBER },
        { label: 'Mémoire vaccinale', score: 18, color: RED },
      ],
    },
    {
      label: "État de l'enveloppe",
      options: [
        { label: 'Intacte', score: 92, color: GREEN },
        { label: 'Dissoute par le savon', score: 10, color: RED },
      ],
    },
  ],
  sceneTag: (v) =>
    v.c[2] === 1
      ? 'Enveloppe dissoute, spicules détachées'
      : v.c[0] === 2
        ? "Surface cellulaire sans point d'accroche"
        : v.c[1] === 2
          ? 'Anticorps déjà en place sur les spicules'
          : 'Spicule en approche du récepteur',
  verdict: (v) =>
    v.c[2] === 1
      ? 'Particule inactivée'
      : v.c[0] === 2
        ? "Cellule hors d'atteinte"
        : v.aff >= 70
          ? 'Entrée possible'
          : 'Entrée improbable',
  reading: (v) =>
    v.c[2] === 1
      ? "Les molécules de savon dissolvent la couche de lipides. Sans enveloppe, les spicules se détachent et la particule ne peut plus s'accrocher à quoi que ce soit."
      : v.c[0] === 2
        ? "La cellule ne porte pas le récepteur : la particule rebondit. C'est ce qui explique qu'un virus ne touche que certains tissus, et parfois une seule espèce."
        : v.c[0] === 1
          ? "Le récepteur d'une autre espèce ressemble sans correspondre tout à fait. L'accroche est faible — c'est la barrière qui limite le passage d'une espèce à l'autre."
          : v.c[1] === 2
            ? 'La mémoire vaccinale permet de produire très vite beaucoup d’anticorps adaptés : les spicules sont recouvertes avant d’atteindre leur récepteur.'
            : "Commence par changer la cellule, pas le virus : tu verras que c'est la serrure qui décide, pas la clé.",
  probes: [
    { text: 'Sans récepteur compatible, rien ne se passe.', done: (v) => v.c[0] === 2 },
    {
      text: "Un récepteur d'une autre espèce donne une accroche faible.",
      done: (v) => v.c[0] === 1,
    },
    { text: 'La mémoire vaccinale bloque avant la fixation.', done: (v) => v.c[1] === 2 },
    { text: 'Le savon suffit à inactiver une particule enveloppée.', done: (v) => v.c[2] === 1 },
  ],
  caveat:
    "Le tropisme d'un virus — les tissus et les espèces qu'il peut infecter — dépend d'abord des récepteurs présents à la surface des cellules.",
}

/** Inverser B28 et B29 garde l'affinité tout en changeant la vitesse d'action :
 *  c'est l'origine des insulines rapides. */
export const insuline: CPage = {
  id: 'insuline',
  lede: "Casse un pont disulfure, change un résidu, et regarde si l'hormone tient encore sur son récepteur.",
  fitLabel: 'Hormone contre récepteur',
  probeName: 'insuline',
  targetName: 'récepteur',
  threshold: 45,
  defaults: [0, 0, 0],
  groups: [
    {
      label: 'Ponts disulfure',
      options: [
        { label: 'Les trois en place', score: 95, color: GREEN },
        { label: 'Pont A7–B7 rompu', score: 30, color: RED },
        { label: 'Pont interne A6–A11 rompu', score: 62, color: AMBER },
      ],
    },
    {
      label: 'Extrémité de la chaîne B',
      options: [
        { label: "Séquence d'origine", score: 90, color: GREEN },
        { label: 'B28 et B29 inversés', score: 88, color: GREEN },
        { label: 'B25 remplacé', score: 44, color: AMBER },
      ],
    },
    {
      label: 'Récepteur de la cellule',
      options: [
        { label: 'Sensible', score: 92, color: GREEN },
        { label: 'Peu sensible', score: 45, color: AMBER },
      ],
    },
  ],
  sceneTag: (v) =>
    v.c[0] === 1
      ? 'Les deux chaînes se désolidarisent'
      : v.c[2] === 1
        ? 'Récepteur présent mais peu réactif'
        : v.c[1] === 1
          ? 'Extrémité modifiée, cœur intact'
          : 'Hormone face à son récepteur',
  verdict: (v) =>
    v.c[0] === 1 ? 'Hormone inactive' : v.aff >= 70 ? 'Signal transmis' : 'Signal faible',
  reading: (v) =>
    v.c[0] === 1
      ? "Sans le pont A7–B7, les deux chaînes ne tiennent plus ensemble. L'hormone perd sa forme et ne se fixe presque plus : un seul pont décide de tout."
      : v.c[1] === 1
        ? "Inverser ces deux résidus ne change presque rien à l'affinité, mais empêche l'hormone de s'agréger en hexamères. Elle agit donc plus vite — c'est exactement ainsi qu'on a obtenu les insulines rapides."
        : v.c[2] === 1
          ? "L'hormone est parfaite, c'est la cellule qui répond mal. Voilà pourquoi on peut avoir une glycémie haute avec une insuline normale."
          : v.c[0] === 2
            ? "Ce pont-là referme une boucle à l'intérieur de la chaîne A. Le casser gêne, mais moins que de séparer les deux chaînes."
            : 'Casse les ponts un par un : tu verras qu’ils ne comptent pas tous autant.',
  probes: [
    { text: 'Un seul pont disulfure peut tout faire perdre.', done: (v) => v.c[0] === 1 },
    { text: "Les trois ponts n'ont pas le même poids.", done: (v) => v.c[0] === 2 },
    {
      text: "Changer deux résidus peut garder l'affinité et changer la vitesse d'action.",
      done: (v) => v.c[1] === 1,
    },
    {
      text: 'Une hormone parfaite ne suffit pas si le récepteur répond mal.',
      done: (v) => v.c[2] === 1,
    },
  ],
  caveat:
    "L'insuline rapide utilisée en clinique vient d'une inversion de deux résidus en bout de chaîne B, qui empêche l'hormone de se regrouper.",
}
