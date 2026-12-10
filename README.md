# EsgisCoin — Blockchain pédagogique

Projet composé de deux parties :

- `naivecoin-master/` : nœud blockchain (Express.js, Proof-of-Work SHA-256, EdDSA).
- `esgiscoin-ui/` : interface web (Next.js 16, React 19, Tailwind v4).

Aucune connexion internet n'est nécessaire pour faire tourner le projet en local.

## Prérequis

- Node.js v20 ou plus (testé avec v26).
- npm (fourni avec Node.js).
- Git (optionnel, pour cloner).
- Un terminal : Git Bash (recommandé sur Windows) ou PowerShell.

## Structure

```
blockchain new/
├── naivecoin-master/   # nœud Express
├── esgiscoin-ui/       # interface Next.js
├── guide.html          # guide hors ligne (ouvrir dans un navigateur)
└── README.md
```

## 1. Démarrer un nœud (backend Express)

Le nœud écoute sur `localhost` (IPv6 `::1`) par défaut. La variable d'environnement `PORT` est **obligatoire** : l'option `-p` est écrasée par `PORT` si celle-ci vaut 0.

### Bash (Git Bash)

```bash
cd naivecoin-master
PORT=3001 node bin/naivecoin.js --name 1
```

### PowerShell

```powershell
cd naivecoin-master
$env:PORT="3001"
$env:NAME="1"
node bin/naivecoin.js
```

Au démarrage, le nœud affiche :

- son adresse de portefeuille de minage (`Node wallet address`),
- ses 12 mots de récupération (`Node wallet recovery words`),
- l'URL de la console du nœud : `http://localhost:3001/miner`.

La console du nœud (`/miner`) permet de miner manuellement (un clic = un bloc).

### Créer un second nœud

```bash
# Bash
PORT=3002 node bin/naivecoin.js --name 2

# PowerShell
$env:PORT="3002"; $env:NAME="2"; node bin/naivecoin.js
```

Chaque nœud a son propre portefeuille dans `data/<nom>/miner.json`. Le premier bloc (Genesis) est miné sans transaction ; ensuite un bloc ne se mine que s'il y a une transaction en attente.

## 2. Démarrer l'interface (frontend Next.js)

```bash
cd esgiscoin-ui
npm install          # une seule fois
npm run dev          # serveur de dev → http://localhost:3000
```

Pour un build de production :

```bash
npm run build        # utilise --webpack (Turbopack échoue sur Windows)
npm run start        # sert le build sur http://localhost:3000
```

L'interface se connecte par défaut au nœud `http://localhost:3001`. Pour changer de nœud, utilisez le sélecteur de nœud dans l'en-tête.

## 3. Connecter deux nœuds

### Sur le même PC

Lancez le nœud 1 en indiquant le nœud 2 comme pair :

Bash :
```bash
cd naivecoin-master
PEERS=http://localhost:3002 PORT=3001 node bin/naivecoin.js --name 1
```

Dans un second terminal :
```bash
PEERS=http://localhost:3001 PORT=3002 node bin/naivecoin.js --name 2
```

Les deux nœuds s'ajoutent mutuellement au démarrage. Vérifiez dans l'interface (page Pairs) : `http://localhost:3000/peers`.

Sinon, ajoutez le pair à la main dans l'interface : page Pairs → « Ajouter un pair » → `http://localhost:3002`.

### Sur deux PC du même réseau Wi-Fi

1. Sur le PC qui héberge le nœud, trouvez son adresse IP locale :
   - Windows : `ipconfig` → « Adresse IPv4 » (ex. `192.168.1.42`).
   - Linux/macOS : `ip a` ou `ifconfig`.

2. Lancez le nœud en écoutant sur toutes les interfaces :

   Bash :
   ```bash
   HOST=0.0.0.0 PORT=3001 node bin/naivecoin.js --name 1
   ```
   PowerShell :
   ```powershell
   $env:HOST="0.0.0.0"; $env:PORT="3001"; node bin/naivecoin.js
   ```

3. Sur l'autre PC, lancez le second nœud en pointant vers l'IP du premier :
   ```bash
   PEERS=http://192.168.1.42:3001 PORT=3002 node bin/naivecoin.js --name 2
   ```

4. Dans l'interface de l'autre PC, connectez-vous au nœud distant : `http://192.168.1.42:3001`.

5. Si la connexion échoue, autorisez Node.js dans le pare-feu Windows (port 3001).

Note : `localhost` ne marche pas entre deux PC. Utilisez toujours l'adresse IP locale.

## 4. Miner

Le minage est manuel et réservé à l'opérateur du nœud :

1. Ouvrez `http://localhost:3001/miner` (console du nœud).
2. Cliquez « Miner le bloc de départ » (premier bloc) ou « Miner maintenant » (s'il y a des transactions en attente).
3. Le bloc contient jusqu'à 2 transactions (`TRANSACTIONS_PER_BLOCK`), plus les frais et la récompense de 50 EGC.

Si aucune transaction n'attend, le bouton affiche « Rien à miner » (sauf pour le premier bloc).

## 5. Portefeuille

- Un portefeuille est créé avec 0 EGC. Le premier argent vient du minage.
- Dans l'interface : page « Portefeuille » → créer un portefeuille (12 mots).
- Pour recevoir des EGC de test : bouton « Recevoir 10 EGC du nœud » (prélève sur les EGC minés du nœud, pas de création de pièces).

## 6. Dépannage

| Problème | Cause / Solution |
|---|---|
| `npm run dev` manquant dans naivecoin-master | Le backend n'a pas de script dev. Utilisez `node bin/naivecoin.js`. |
| Port 3001 déjà utilisé | Un autre nœud tourne. Changez `PORT`. |
| `http://127.0.0.1:3001` ne répond pas | Le nœud écoute sur `::1`. Utilisez `http://localhost:3001`. |
| `-p 3002` ignoré | La variable `PORT` (souvent 0) écrase `-p`. Utilisez `PORT=3002`. |
| Aucun pair dans la liste | Les pairs sont en mémoire. Lancez avec `PEERS=...` ou ajoutez à la main. |
| Les utilisateurs n'apparaissent pas dans Pairs | Les pairs sont des nœuds, pas des navigateurs. |
| Build Next.js échoue (Turbopack) | Utilisez `npm run build` (qui utilise `--webpack`). |
| `usePathname()` hors Suspense | Corrigé : les pages client sont wrappées dans un server component. |

## 7. Fichiers de données

- `naivecoin-master/data/<nom>/miner.json` : portefeuille de minage du nœud (12 mots).
- `esgiscoin-ui` : le portefeuille du navigateur est dans `localStorage` (`esgiscoin.wallet`), le nœud sélectionné dans `esgiscoin.node`.

Pour repartir de zéro, supprimez `data/` et videz le localStorage du navigateur.

## 8. Tests

```bash
cd naivecoin-master
npm test
```
