/* Correctif ciblé SVP pour AbsoluTCG V17.2.
   Ne lance aucune requête et ne modifie aucun prix existant au chargement. */
(() => {
  'use strict';
  if (typeof tgFindEpisode !== 'function') {
    console.warn('Correctif SVP : tgFindEpisode indisponible');
    return;
  }
  const oldFind = tgFindEpisode;
  tgFindEpisode = async function(setId) {
    if (String(setId).trim().toLowerCase() === 'svp') {
      const settings = U && U.settings;
      if (!settings) throw Error('Réglages SVP indisponibles');
      // L'épisode 23 est SV Black Star Promos (et non les promos japonaises SV-P).
      const map = settings.tgEp || (settings.tgEp = {});
      if (map[setId] !== 23) {
        map[setId] = 23;
        if (typeof saveU === 'function') saveU(false);
      }
      return 23;
    }
    return oldFind(setId);
  };
})();
