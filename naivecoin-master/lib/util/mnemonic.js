const crypto = require('crypto');

// Same idea as the UI list: 12 unique words, easy to write down.
const WORDLIST = [
    'horizon', 'atelier', 'cahier', 'boussole', 'cristal', 'nuage', 'source', 'rivage',
    'sommet', 'prisme', 'signal', 'valeur', 'ancre', 'brise', 'clarte', 'dunes',
    'eclat', 'foret', 'glacier', 'jardin', 'lumiere', 'marbre', 'ocean', 'phare',
    'abeille', 'argent', 'aurore', 'bambou', 'bassin', 'berger', 'bougie', 'bureau',
    'cactus', 'calme', 'canard', 'cascade', 'cedre', 'cerise', 'chateau', 'colline',
    'corail', 'cuivre', 'dauphin', 'diamant', 'drapeau', 'ecurie', 'etoile', 'falaise',
    'feuille', 'flamme', 'fontaine', 'galet', 'gazon', 'harpe', 'ivoire', 'lanterne',
    'lichen', 'lotus', 'maison', 'miroir', 'montagne', 'mousson', 'neige', 'oranger',
    'palais', 'papillon', 'parfum', 'plume', 'prairie', 'raisin', 'riviere', 'rocher',
    'roseau', 'safran', 'sable', 'sentier', 'soleil', 'tulipe', 'velours', 'verger',
    'voyage', 'zenith',
];

function generateMnemonic(count = 12) {
    const pool = WORDLIST.slice();
    const picked = [];

    while (picked.length < count && pool.length > 0) {
        const index = crypto.randomInt(pool.length);
        picked.push(pool[index]);
        pool.splice(index, 1);
    }

    return picked.join(' ');
}

module.exports = { generateMnemonic };
