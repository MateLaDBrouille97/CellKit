import { Link } from 'react-router-dom'
import { Fleche, V3Langue } from '@/components/V3Shell'
import { champ, LEGAL } from '@/lib/legal'
import { useLangue } from '@/lib/langue'

/**
 * Mentions légales, confidentialité et conditions d'utilisation.
 *
 * Page à part, écrite dans les deux langues en dur : le traducteur automatique
 * de l'interface n'a pas à décider du sens d'un texte juridique. Le même
 * sélecteur FR | EN que partout ailleurs choisit la version affichée.
 */

type Bloc = { h: string; p?: string[]; li?: string[] }
type Section = { id: string; titre: string; blocs: Bloc[] }

const FR: Section[] = [
  {
    id: 'resume',
    titre: 'En bref',
    blocs: [{
      h: '',
      li: [
        'CellKit est gratuit, sans publicité, sans compte et sans formulaire.',
        'Aucun témoin (cookie), aucun traceur, aucun outil de mesure d’audience. Le site ne sait pas qui vous êtes et ne cherche pas à le savoir.',
        'Quatre réglages d’affichage restent dans votre navigateur et ne nous sont jamais envoyés.',
        'C’est un outil pédagogique : les scènes 3D et les simulations sont des représentations simplifiées, pas un avis médical ni un protocole de laboratoire.',
        'Les modèles anatomiques viennent de bases ouvertes et restent sous leurs licences : voir Sources et licences.',
      ],
    }],
  },
  {
    id: 'editeur',
    titre: 'Qui publie ce site',
    blocs: [
      {
        h: '',
        li: [
          `Éditeur : ${LEGAL.editeur}${LEGAL.forme ? `, ${LEGAL.forme}` : ''}`,
          `Numéro d’entreprise du Québec (NEQ) : ${champ(LEGAL.neq, false)}`,
          `Adresse : ${champ(LEGAL.adresse, false)}`,
          `Courriel : ${champ(LEGAL.courriel, false)}`,
          `Responsable de la publication et de la protection des renseignements personnels : ${champ(LEGAL.responsable, false)}`,
        ],
      },
      {
        h: 'Hébergement',
        p: [`Pages et fichiers du site : ${champ(LEGAL.hebergeur, false)}${LEGAL.hebergeurAdresse ? ` — ${LEGAL.hebergeurAdresse}` : ''}.`],
      },
      {
        h: 'Propriété intellectuelle',
        p: [
          'Le code de l’application, ses textes, ses scènes 3D et le nom ÖTOMATA AGENCY appartiennent à l’éditeur.',
          'Les modèles anatomiques et les structures moléculaires appartiennent à leurs producteurs et restent soumis à leurs licences, citées plus bas. Vous pouvez partager un lien et des captures d’écran en citant le site et les sources affichées. L’aspiration automatisée et massive des fichiers n’est pas autorisée ; adressez-vous aux producteurs, qui les diffusent librement.',
        ],
      },
    ],
  },
  {
    id: 'confidentialite',
    titre: 'Politique de confidentialité',
    blocs: [
      {
        h: '',
        p: ['Cette politique s’applique à tous les visiteurs. Elle tient compte de la loi québécoise sur la protection des renseignements personnels dans le secteur privé (« Loi 25 »), du règlement européen sur la protection des données (RGPD) et de la loi suisse sur la protection des données (LPD).'],
      },
      {
        h: 'Ce que le site reçoit',
        li: [
          'Données techniques de connexion : adresse IP, date et heure, fichier demandé, type de navigateur. Elles sont reçues par l’hébergeur, comme pour tout site web, pour vous envoyer les pages et protéger le site. Nous ne les copions pas et ne tenons aucun fichier de visiteurs.',
          'Quatre réglages d’affichage gardés dans votre propre navigateur : la page du livre ouverte en dernier, le dernier organisme visité, la vitesse d’animation choisie et la langue (noms techniques : ck-livre-page, ck-regne, ck-vitesse, ck-langue). Ces réglages ne nous sont jamais envoyés et vous pouvez les effacer en vidant les données du site dans votre navigateur.',
          'Vos messages, si vous nous écrivez : gardés le temps de traiter la demande, puis au plus trois ans.',
        ],
      },
      {
        h: 'Ce que le site ne fait pas',
        li: [
          'Aucun témoin (cookie), aucun pixel, aucun script de mesure ou de publicité, aucun réseau social intégré.',
          'Aucune géolocalisation, aucun profilage, aucune identification, aucune décision automatisée vous concernant.',
          'Aucun compte, aucun formulaire, aucune lettre d’information.',
          'Aucune vente, location ou cession de données à qui que ce soit.',
        ],
      },
      {
        h: 'Vos droits',
        p: ['Vous pouvez demander l’accès aux renseignements qui vous concernent, leur correction, leur suppression, ainsi que le retrait de votre consentement. Écrivez à l’adresse indiquée plus haut ; la réponse est donnée dans un délai de 30 jours. En cas de désaccord, vous pouvez saisir la Commission d’accès à l’information du Québec, ou l’autorité de protection des données de votre pays.'],
      },
      {
        h: 'Mineurs',
        p: ['Le site s’adresse à un large public, y compris scolaire. Il ne demande ni ne conserve aucune donnée personnelle, ce qui vaut aussi pour les mineurs.'],
      },
      {
        h: 'Sécurité',
        p: ['Le site est servi en HTTPS. Comme il ne recueille ni compte ni donnée personnelle, il n’existe aucune base de visiteurs à protéger.'],
      },
    ],
  },
  {
    id: 'conditions',
    titre: 'Conditions d’utilisation',
    blocs: [
      {
        h: 'Un outil pédagogique',
        p: [
          'CellKit montre la biologie à cinq échelles, de l’organisme à la molécule. Les scènes 3D, les simulations cellulaires et les planches sont des représentations simplifiées, calibrées sur des ordres de grandeur publiés et volontairement caricaturées pour rester lisibles. Chaque page indique en pied où s’arrête son modèle.',
          'Les contenus ne constituent ni un avis médical, ni un diagnostic, ni une recommandation de traitement. Pour toute question de santé, adressez-vous à un professionnel.',
          'Les pages « Méthodes » décrivent la logique d’une manipulation, pas son mode opératoire. Une manipulation réelle se fait avec le protocole de son laboratoire et un encadrement, dans le respect des règles de sécurité et de la réglementation applicable.',
        ],
      },
      {
        h: 'Responsabilité',
        p: ['Le site est fourni tel quel, sans garantie d’exactitude, d’exhaustivité ni de disponibilité. L’éditeur ne peut être tenu responsable d’un dommage résultant de l’usage du site ou de l’impossibilité d’y accéder. Les liens vers des sites externes sont donnés pour information ; leur contenu n’engage que leurs auteurs.'],
      },
      {
        h: 'Usages interdits',
        li: [
          'Tenter d’entraver le fonctionnement du site, d’en contourner la sécurité ou d’y accéder par un moyen automatisé abusif.',
          'Extraire massivement les fichiers 3D ou de données pour les rediffuser sans respecter les licences citées plus bas.',
          'Présenter le contenu comme un avis médical, un document officiel ou un protocole de laboratoire validé.',
        ],
      },
      {
        h: 'Droit applicable',
        p: ['Les présentes conditions sont soumises au droit en vigueur au Québec (Canada). Les tribunaux du district judiciaire du siège de l’éditeur sont compétents, sous réserve des règles protectrices d’ordre public du pays de résidence de l’utilisateur.'],
      },
      {
        h: 'Modifications',
        p: ['Ces textes peuvent être modifiés. La date de dernière mise à jour figure en haut de la page.'],
      },
    ],
  },
  {
    id: 'sources',
    titre: 'Sources et licences',
    blocs: [
      {
        h: '',
        li: [
          'Corps humain : base MakeHuman, CC0.',
          'Organes, muscles et os : BodyParts3D (Database Center for Life Science), CC-BY-SA 2.1 JP, via Z-Anatomy, CC-BY-SA 4.0. Les modèles dérivés affichés ici restent sous CC-BY-SA 4.0.',
          'Molécules : composants chimiques de la wwPDB (Protein Data Bank).',
          'Références scientifiques : les travaux cités au bas des planches et des pathologies, repérables par leur DOI.',
          'Les autres scènes, simulations cellulaires, textes et illustrations sont de l’éditeur.',
        ],
      },
    ],
  },
  {
    id: 'contact',
    titre: 'Demandes et signalements',
    blocs: [{
      h: '',
      p: [
        `Une erreur scientifique, un problème de licence, une question sur vos données : écrivez à ${champ(LEGAL.courriel, false)}, en indiquant la page concernée.`,
        'Les signalements d’erreur scientifique sont les bienvenus : ils sont vérifiés dans la littérature avant correction.',
      ],
    }],
  },
]

const EN: Section[] = [
  {
    id: 'resume',
    titre: 'In brief',
    blocs: [{
      h: '',
      li: [
        'CellKit is free, with no advertising, no account and no forms.',
        'No cookies, no trackers, no audience measurement. The site does not know who you are and does not try to find out.',
        'Four display settings stay in your browser and are never sent to us.',
        'It is a teaching tool: the 3D scenes and simulations are simplified representations, not medical advice or a laboratory protocol.',
        'The anatomical models come from open databases and remain under their own licences: see Sources and licences.',
      ],
    }],
  },
  {
    id: 'editeur',
    titre: 'Who publishes this site',
    blocs: [
      {
        h: '',
        li: [
          `Publisher: ${LEGAL.editeur}${LEGAL.forme ? `, ${LEGAL.forme}` : ''}`,
          `Quebec enterprise number (NEQ): ${champ(LEGAL.neq, true)}`,
          `Address: ${champ(LEGAL.adresse, true)}`,
          `Email: ${champ(LEGAL.courriel, true)}`,
          `Publication manager and privacy officer: ${champ(LEGAL.responsable, true)}`,
        ],
      },
      {
        h: 'Hosting',
        p: [`Pages and files of the site: ${champ(LEGAL.hebergeur, true)}${LEGAL.hebergeurAdresse ? ` — ${LEGAL.hebergeurAdresse}` : ''}.`],
      },
      {
        h: 'Intellectual property',
        p: [
          'The code of the application, its texts, its 3D scenes and the name ÖTOMATA AGENCY belong to the publisher.',
          'The anatomical models and molecular structures belong to their producers and remain under their licences, listed below. You may share a link and screenshots, citing the site and the sources shown. Automated bulk downloading of the files is not permitted; please go to the producers, who distribute them freely.',
        ],
      },
    ],
  },
  {
    id: 'confidentialite',
    titre: 'Privacy policy',
    blocs: [
      {
        h: '',
        p: ['This policy applies to all visitors. It takes into account the Quebec private-sector privacy act (“Law 25”), the European General Data Protection Regulation (GDPR) and the Swiss Federal Act on Data Protection (FADP).'],
      },
      {
        h: 'What the site receives',
        li: [
          'Technical connection data: IP address, date and time, file requested, browser type. These are received by the host, as for any website, to send you the pages and protect the site. We do not copy them and we keep no visitor records.',
          'Four display settings kept in your own browser: the book page you last opened, the last organism visited, the animation speed chosen and the language (technical names: ck-livre-page, ck-regne, ck-vitesse, ck-langue). These settings are never sent to us and you can delete them by clearing the site’s data in your browser.',
          'Your messages, if you write to us: kept for as long as it takes to deal with the request, and no more than three years.',
        ],
      },
      {
        h: 'What the site does not do',
        li: [
          'No cookies, no pixels, no measurement or advertising scripts, no embedded social networks.',
          'No geolocation, no profiling, no identification, no automated decisions about you.',
          'No accounts, no forms, no newsletter.',
          'No sale, rental or transfer of data to anyone.',
        ],
      },
      {
        h: 'Your rights',
        p: ['You may ask for access to information concerning you, its correction or deletion, and withdraw your consent. Write to the address above; a reply is given within 30 days. If you disagree with the outcome, you may contact the Commission d’accès à l’information du Québec, or the data protection authority of your own country.'],
      },
      {
        h: 'Minors',
        p: ['The site is aimed at a broad audience, including schools. It neither asks for nor keeps any personal data, which applies to minors as well.'],
      },
      {
        h: 'Security',
        p: ['The site is served over HTTPS. Since it collects neither accounts nor personal data, there is no visitor database to protect.'],
      },
    ],
  },
  {
    id: 'conditions',
    titre: 'Terms of use',
    blocs: [
      {
        h: 'A teaching tool',
        p: [
          'CellKit shows biology at five scales, from the organism to the molecule. The 3D scenes, cell simulations and plates are simplified representations, calibrated on published orders of magnitude and deliberately caricatured to stay readable. Each page states in its footer where its model stops.',
          'The content is not medical advice, a diagnosis or a treatment recommendation. For any health question, speak to a professional.',
          'The “Methods” pages describe the logic of a procedure, not how to carry it out. A real experiment is done with your own laboratory’s protocol and with supervision, following the applicable safety rules and regulations.',
        ],
      },
      {
        h: 'Liability',
        p: ['The site is provided as is, without warranty of accuracy, completeness or availability. The publisher cannot be held liable for any damage resulting from use of the site or from being unable to access it. Links to external sites are given for information; their content is the responsibility of their authors alone.'],
      },
      {
        h: 'Prohibited uses',
        li: [
          'Attempting to disrupt the operation of the site, bypass its security or access it by abusive automated means.',
          'Bulk extraction of the 3D or data files for redistribution without respecting the licences listed below.',
          'Presenting the content as medical advice, an official document or a validated laboratory protocol.',
        ],
      },
      {
        h: 'Governing law',
        p: ['These terms are governed by the law in force in Quebec (Canada). The courts of the judicial district of the publisher’s head office have jurisdiction, subject to the mandatory protective rules of the user’s country of residence.'],
      },
      {
        h: 'Changes',
        p: ['These texts may be amended. The date of the last update appears at the top of the page.'],
      },
    ],
  },
  {
    id: 'sources',
    titre: 'Sources and licences',
    blocs: [
      {
        h: '',
        li: [
          'Human body: MakeHuman base, CC0.',
          'Organs, muscles and bones: BodyParts3D (Database Center for Life Science), CC-BY-SA 2.1 JP, via Z-Anatomy, CC-BY-SA 4.0. The derived models shown here remain under CC-BY-SA 4.0.',
          'Molecules: chemical components from the wwPDB (Protein Data Bank).',
          'Scientific references: the work cited at the foot of the plates and disease pages, identifiable by its DOI.',
          'The other scenes, cell simulations, texts and illustrations are the publisher’s own.',
        ],
      },
    ],
  },
  {
    id: 'contact',
    titre: 'Requests and reports',
    blocs: [{
      h: '',
      p: [
        `A scientific error, a licensing problem, a question about your data: write to ${champ(LEGAL.courriel, true)}, naming the page concerned.`,
        'Reports of scientific errors are welcome: they are checked against the literature before any correction.',
      ],
    }],
  },
]

export function Mentions() {
  const en = useLangue() === 'en'
  const sections = en ? EN : FR

  return (
    <div className="v3-cadre min-h-screen bg-canvas" lang={en ? 'en' : 'fr'}>
      <header className="flex items-center gap-4 border-b border-hairline px-5 py-3">
        <Link to="/" className="inline-flex items-center gap-2 text-[13px] text-ink hover:underline">
          <Fleche sens="gauche" taille="m" />
          {en ? 'Back to the book' : 'Retour au livre'}
        </Link>
        <span className="ml-auto"><V3Langue /></span>
      </header>

      <main className="mx-auto max-w-[760px] px-5 pb-24 pt-10">
        <h1 className="mt-2 text-[27px] font-bold leading-[1.06] tracking-[-0.03em] text-ink">
          {en ? 'Legal information' : 'Informations légales'}
        </h1>
        <p className="mt-2 text-[13px] text-ink-muted">
          {en ? `Last updated: ${LEGAL.majLeEn}. These texts are deliberately written in plain language.`
              : `Dernière mise à jour : ${LEGAL.majLe}. Ces textes sont écrits en langage simple, volontairement.`}
        </p>

        <nav aria-label={en ? 'Contents' : 'Sommaire'} className="mt-5 flex flex-wrap gap-x-4 gap-y-1.5 border-y border-hairline py-3">
          {sections.map((s) => (
            <a key={s.id} href={`#${s.id}`} className="text-[12.5px] text-ink-soft hover:text-ink hover:underline">{s.titre}</a>
          ))}
        </nav>

        {sections.map((s) => (
          <section key={s.id} id={s.id} className="mt-9 scroll-mt-6">
            <h2 className="text-[19px] font-semibold tracking-[-0.02em] text-ink">{s.titre}</h2>
            {s.blocs.map((b, i) => (
              <div key={i} className="mt-3">
                {b.h && <h3 className="mt-5 text-[14px] font-semibold text-ink">{b.h}</h3>}
                {b.p?.map((t, k) => <p key={k} className="mt-2 text-[14px] leading-[1.6] text-ink-soft">{t}</p>)}
                {b.li && (
                  <ul className="mt-2 flex list-disc flex-col gap-1.5 pl-5 text-[14px] leading-[1.6] text-ink-soft">
                    {b.li.map((t, k) => <li key={k}>{t}</li>)}
                  </ul>
                )}
              </div>
            ))}
          </section>
        ))}

        <p className="mt-12 border-t border-hairline pt-4 font-mono text-[11px] text-ink-faint">
          {LEGAL.editeur}{LEGAL.site ? ` · ${LEGAL.site}` : ''}
        </p>
      </main>
    </div>
  )
}
