/* en-tête : menu mobile et listes déroulantes */
const tete = document.querySelector('.tete');
const bouton = tete.querySelector('.ouvrir');
const listes = [...tete.querySelectorAll('details')];
bouton.addEventListener('click', () => {
  const o = tete.classList.toggle('ouvert');
  bouton.setAttribute('aria-expanded', o);
  bouton.textContent = o ? 'Fermer' : 'Menu';
});
document.addEventListener('click', e => listes.forEach(d => { if (!d.contains(e.target)) d.open = false; }));
document.addEventListener('keydown', e => { if (e.key === 'Escape') listes.forEach(d => { d.open = false; }); });
listes.forEach(d => d.addEventListener('toggle', () => { if (d.open) listes.forEach(x => { if (x !== d) x.open = false; }); }));

const calme = matchMedia('(prefers-reduced-motion: reduce)').matches;

/* les blocs entrent un par un ; sans script ou sans mouvement, tout est déjà là */
if (!calme && 'IntersectionObserver' in window) {
  const els = [...document.querySelectorAll('[data-entre]')];
  const vue = new IntersectionObserver(es => es.forEach(e => {
    if (e.isIntersecting) { e.target.classList.add('la'); vue.unobserve(e.target); }
  }), { rootMargin: '0px 0px -6% 0px' });
  document.documentElement.classList.add('mvt');
  els.forEach(el => vue.observe(el));
}

/* sommaire des guides : replié sur téléphone, la partie en cours est marquée */
const onglets = document.querySelector('.onglets');
if (onglets) {
  const boite = onglets.querySelector('details');
  const petit = matchMedia('(max-width: 900px)');
  const regler = () => { boite.open = !petit.matches; };
  petit.addEventListener('change', regler);
  regler();
  onglets.addEventListener('click', e => { if (petit.matches && e.target.closest('a')) boite.open = false; });
  const liens = [...onglets.querySelectorAll('a')];
  const parties = liens.map(a => document.getElementById(a.hash.slice(1)));
  const suivre = () => {
    let k = 0;
    parties.forEach((p, i) => { if (p && p.getBoundingClientRect().top < innerHeight * .35) k = i; });
    liens.forEach((a, i) => a.classList.toggle('ici', i === k));
  };
  addEventListener('scroll', suivre, { passive: true });
  suivre();
}

/* formulaire de contact : prépare l'e-mail dans la messagerie du visiteur, le site n'envoie rien */
document.querySelector('form.message')?.addEventListener('submit', e => {
  e.preventDefault();
  const f = new FormData(e.target);
  const corps = `${f.get('message')}\n\n${f.get('prenom')} ${f.get('nom')}\n${f.get('email')}\n${f.get('tel')}`;
  location.href = 'mailto:info@agirluxembourg.com?subject=' + encodeURIComponent('Demande depuis le site') + '&body=' + encodeURIComponent(corps);
});

/* les façades de tiroirs : un seul ouvert à la fois */
document.querySelectorAll('.facades').forEach(function (bloc) {
  var boutons = bloc.querySelectorAll('.facade');
  function ouvrir(choisi) {
    boutons.forEach(function (b) {
      var oui = b === choisi;
      b.setAttribute('aria-expanded', oui);
      document.getElementById(b.getAttribute('aria-controls')).hidden = !oui;
    });
  }
  bloc.classList.add('pret');
  ouvrir(boutons[0]);
  boutons.forEach(function (b) { b.addEventListener('click', function () {
    ouvrir(b);
    var fiche = document.getElementById(b.getAttribute('aria-controls'));
    if (fiche.getBoundingClientRect().top > innerHeight - 140) {
      fiche.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    }
  }); });
});
