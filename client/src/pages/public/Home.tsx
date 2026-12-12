import { ArrowDown, ArrowUp, ArrowUpRight, Headphones, Phone, Play } from "lucide-react";
import { Link } from "react-router-dom";

const media = "/presentation";
const screens = [
  {
    image: "groups", label: "Organisation", title: "Une place pour chaque élève.",
    description: "Avant de confirmer une inscription, retrouvez le professeur, les horaires et les places disponibles dans chaque groupe.",
    alt: "Écran Groupes et cours : cartes des groupes avec professeur, effectif et horaires",
  },
  {
    image: "attendance", label: "Présences", title: "L’appel, séance par séance.",
    description: "Le professeur ouvre son groupe et distingue en quelques gestes les élèves présents, absents, en retard ou excusés.",
    alt: "Feuille d’appel avec les élèves du groupe et les boutons de suivi des présences",
  },
  {
    image: "payments", label: "Finances", title: "Du premier acompte au reçu.",
    description: "Enregistrez un règlement, vérifiez le solde d’une famille et retrouvez les échéances en retard sans reprendre vos calculs.",
    alt: "Écran des règlements montrant les montants encaissés, les soldes et les échéances",
  },
];

export function Home() {
  return (
    <div className="min-h-screen bg-[#fffaf4] text-slate-950">
      <header className="border-b border-stone-200">
        <nav aria-label="Navigation principale" className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-4 sm:px-8 lg:px-12">
          <a href="#accueil" className="flex items-center gap-2 text-lg font-extrabold tracking-tight">
            <span aria-hidden="true" className="grid h-7 w-7 place-items-center rounded-full border-2 border-rose-600"><span className="h-2.5 w-2.5 rounded-full bg-rose-600" /></span>
            <span>Nexo<span className="text-rose-700">Manager</span></span>
          </a>
          <div className="flex items-center gap-6 text-sm font-semibold">
            <a className="hidden sm:block hover:text-rose-700" href="#apercus">Les fonctionnalités</a>
            <a className="hidden sm:block hover:text-rose-700" href="#video">La vidéo</a>
            <a className="hidden md:block hover:text-rose-700" href="#support">Support</a>
            <Link to="/login" className="rounded-full bg-slate-950 px-4 py-2.5 text-white hover:bg-rose-700">Connexion</Link>
          </div>
        </nav>
      </header>
      <main>
        <section id="accueil" className="mx-auto grid max-w-7xl items-center gap-9 px-4 py-12 sm:px-8 sm:py-16 lg:grid-cols-[0.85fr_1.15fr] lg:px-12 lg:py-24">
          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-rose-700">Gestion des centres de soutien scolaire</p>
            <h1 className="mt-4 text-4xl font-extrabold leading-tight tracking-tight sm:text-5xl xl:text-6xl">Moins de registres.<br /><span className="text-rose-700">Plus de temps pour vos élèves.</span></h1>
            <p className="mt-5 max-w-lg text-base leading-relaxed text-slate-600">De l’inscription au dernier reçu, NexoManager réunit les groupes, les présences et les règlements de votre centre dans une seule application.</p>
            <div className="mt-7 flex flex-wrap items-center gap-4 text-sm font-bold">
              <a href="#video" className="inline-flex items-center gap-2 rounded-full bg-rose-700 px-5 py-3 text-white hover:bg-rose-800"><Play size={16} aria-hidden="true" /> Voir la démo</a>
              <a href="#apercus" className="inline-flex items-center gap-2 underline decoration-rose-400 underline-offset-4">Explorer les écrans <ArrowDown size={16} aria-hidden="true" /></a>
            </div>
          </div>
          <figure className="min-w-0 rounded-3xl bg-gradient-to-br from-rose-900 via-rose-700 to-rose-500 p-4 shadow-xl sm:p-7">
            <figcaption className="mb-4 flex flex-wrap justify-between gap-2 text-xs font-semibold text-white"><span>Vue d’ensemble du centre</span><span>Données de démonstration</span></figcaption>
            <img className="block h-auto w-full rounded-lg" src={`${media}/dashboard.webp`} width="1440" height="810" alt="Tableau de bord NexoManager : recettes du centre, effectifs et répartition des règlements" />
          </figure>
        </section>
        <section id="apercus" className="border-y border-stone-200 bg-white">
          <div className="mx-auto max-w-7xl px-4 py-12 sm:px-8 lg:px-12">
            <p className="text-xs font-bold uppercase tracking-widest text-rose-700">Dans l’application</p>
            <h2 className="mt-2 text-3xl font-extrabold tracking-tight sm:text-4xl">Une journée au centre.</h2>
            <div className="mt-8 grid gap-8 md:grid-cols-2 lg:grid-cols-3">
              {screens.map(({ image, label, title, description, alt }, i) => (
                <article key={image} className="min-w-0">
                  <a href={`${media}/${image}.webp`} target="_blank" rel="noreferrer" aria-label={`Agrandir : ${label} (nouvel onglet)`} className="group relative block rounded-2xl border border-slate-200 bg-slate-100 p-2 hover:border-rose-400">
                    <img src={`${media}/${image}.webp`} loading="lazy" width="1120" height="630" alt={alt} className="w-full rounded-lg" />
                    <span className="absolute bottom-3 right-3 rounded-full bg-slate-950 p-1.5 text-white group-hover:bg-rose-700"><ArrowUpRight size={16} aria-hidden="true" /></span>
                  </a>
                  <p className="mt-4 text-xs font-bold uppercase tracking-widest text-rose-700">0{i + 1} / {label}</p>
                  <h3 className="mt-2 text-xl font-bold">{title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-600">{description}</p>
                </article>
              ))}
            </div>
          </div>
        </section>
        <section id="video" className="bg-slate-950 text-white">
          <div className="mx-auto grid max-w-7xl items-center gap-8 px-4 py-12 sm:px-8 lg:grid-cols-[1fr_2fr] lg:px-12 lg:py-16">
            <div>
              <p className="text-xs font-bold uppercase tracking-widest text-rose-300">Présentation vidéo</p>
              <h2 className="mt-3 text-3xl font-extrabold tracking-tight sm:text-4xl">De l’accueil au tableau de bord.</h2>
              <p className="mt-4 text-sm leading-relaxed text-slate-300">Suivez la visite filmée : entrez dans un centre de démonstration, ouvrez un dossier élève, consultez un groupe et passez de la feuille d’appel aux règlements.</p>
              <p className="mt-3 text-sm text-slate-300">Musique originale, sans voix off. La visite se suit aussi sans le son.</p>
            </div>
            <div className="min-w-0">
              <video className="aspect-video w-full rounded-2xl bg-black" aria-label="Présentation de NexoManager" controls playsInline preload="metadata" poster={`${media}/dashboard.webp`}>
              <source src={`${media}/nexomanager.mp4`} type="video/mp4" />
              <source src={`${media}/nexomanager.webm`} type='video/webm; codecs="vp9,opus"' />
              </video>
              <p className="mt-3 text-xs text-slate-300">Un problème de lecture ? <a href={`${media}/nexomanager.webm`} className="underline underline-offset-4">Ouvrir la version alternative</a> ou <a href={`${media}/nexomanager.mp4`} download className="underline underline-offset-4">télécharger le MP4</a>.</p>
            </div>
          </div>
        </section>
      </main>
      <footer id="support" className="border-t border-slate-700 bg-slate-900 text-slate-300">
        <div className="mx-auto max-w-7xl px-5 sm:px-8 lg:px-12">
          <div className="grid gap-9 py-12 sm:grid-cols-2 lg:grid-cols-[1.4fr_.8fr_1fr] lg:py-16">
            <div className="sm:col-span-2 lg:col-span-1">
              <a href="#accueil" className="inline-flex items-center gap-2.5 text-xl font-extrabold tracking-tight text-white">
                <span aria-hidden="true" className="grid h-8 w-8 place-items-center rounded-full border-2 border-rose-400"><span className="h-3 w-3 rounded-full bg-rose-400" /></span>
                <span>Nexo<span className="text-rose-300">Manager</span></span>
              </a>
              <p className="mt-4 max-w-xs text-sm leading-6">L’espace de gestion des centres de soutien scolaire : élèves, équipes pédagogiques et règlements.</p>
            </div>
            <nav aria-label="Navigation de pied de page" className="flex flex-col items-start gap-3 text-sm">
              <h2 className="mb-1 font-bold text-white">La plateforme</h2>
              <a className="hover:text-rose-300" href="#apercus">Fonctionnalités</a>
              <a className="hover:text-rose-300" href="#video">Démonstration vidéo</a>
              <Link className="hover:text-rose-300" to="/login">Espace de connexion</Link>
            </nav>
            <div>
              <h2 className="mb-4 text-sm font-bold text-white">Contact & assistance</h2>
              <address className="space-y-3 not-italic">
                {[
                  { label: "Assistance technique", number: "06 14 35 10 30", href: "tel:+212614351030", Icon: Headphones },
                  { label: "Contact NexoManager", number: "06 06 06 96 15", href: "tel:+212606069615", Icon: Phone },
                ].map(({ label, number, href, Icon }) => (
                  <a key={href} href={href} className="group flex w-fit items-center gap-3">
                    <span className="rounded-xl border border-slate-700 p-2.5 text-rose-300 group-hover:border-rose-400"><Icon size={16} aria-hidden="true" /></span>
                    <span><span className="block text-xs text-slate-400">{label}</span><strong className="text-sm tracking-wide text-white group-hover:text-rose-300">{number}</strong></span>
                  </a>
                ))}
              </address>
            </div>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-700 py-5 text-xs">
            <span>© {new Date().getFullYear()} NexoManager</span>
            <a href="#accueil" className="inline-flex items-center gap-2 hover:text-white">Haut de page <ArrowUp size={14} aria-hidden="true" /></a>
          </div>
        </div>
      </footer>
    </div>
  );
}
