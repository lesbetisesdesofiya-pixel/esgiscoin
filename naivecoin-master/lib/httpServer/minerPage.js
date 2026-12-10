// Local page for the node operator. Nothing is mined until the operator clicks.
function renderMinerPage({ host, port, address, mnemonic, height, mempool, uiUrl }) {
    const walletUrl = (uiUrl || 'http://localhost:3000').replace(/\/$/, '');
    const blocksUrl = `${walletUrl}/explorer`;
    const peersUrl = `${walletUrl}/peers`;
    const restoreUrl = `${walletUrl}/wallet/create?mode=restore`;
    const canMine = mempool > 0 || height === 0;
    const label = height === 0 ? 'Miner le bloc de départ' : canMine ? 'Miner maintenant' : 'Rien à miner';
    const addressJson = JSON.stringify(address);
    const mnemonicJson = JSON.stringify(mnemonic || '');
    const words = mnemonic ? mnemonic.split(/\s+/) : [];

    return `<!DOCTYPE html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Console du nœud ${host}:${port}</title>
<style>
  :root { color-scheme: light; }
  * { box-sizing: border-box; }
  body { margin: 0; padding: 24px 16px; font-family: Inter, system-ui, -apple-system, sans-serif; background: #f1f5f9; color: #0f172a; }
  main { max-width: 760px; margin: 0 auto; display: flex; flex-direction: column; gap: 16px; }
  h1 { font-size: 22px; margin: 0; letter-spacing: -0.01em; }
  .subtitle { margin: 4px 0 0; color: #475569; font-size: 14px; line-height: 1.5; }
  .card { background: #fff; border: 1px solid #e2e8f0; border-radius: 14px; padding: 18px 20px; display: flex; flex-direction: column; gap: 10px; box-shadow: 0 1px 2px rgba(15,23,42,0.04); }
  .card h2 { font-size: 13px; text-transform: uppercase; letter-spacing: 0.06em; color: #64748b; margin: 0 0 4px; }
  .row { display: flex; justify-content: space-between; align-items: center; gap: 12px; font-size: 14px; }
  .label { color: #475569; }
  .mono { font-family: "JetBrains Mono", ui-monospace, monospace; font-size: 13px; overflow-wrap: anywhere; }
  .value { font-weight: 600; }
  button { align-self: flex-start; padding: 10px 18px; border: 0; border-radius: 10px; background: #1e40af; color: #fff; font-size: 14px; font-weight: 600; cursor: pointer; transition: background 0.15s; }
  button:hover:not(:disabled) { background: #1e3a8a; }
  button:disabled { background: #cbd5e1; color: #475569; cursor: default; }
  button.secondary { background: #fff; color: #1e40af; border: 1px solid #e2e8f0; }
  button.secondary:hover:not(:disabled) { background: #eff6ff; border-color: #bfdbfe; }
  #out { font-size: 14px; min-height: 20px; color: #0f172a; }
  .links { display: flex; flex-wrap: wrap; gap: 8px; }
  .link { display: inline-flex; align-items: center; gap: 6px; padding: 8px 12px; border: 1px solid #e2e8f0; border-radius: 10px; background: #fff; color: #1e40af; font-size: 13px; font-weight: 500; text-decoration: none; transition: background 0.15s, border-color 0.15s; }
  .link:hover { background: #eff6ff; border-color: #bfdbfe; }
  .link .material { font-family: "Material Symbols Outlined"; font-size: 18px; }
  .hint { font-size: 12px; color: #64748b; line-height: 1.5; }
  .status { display: inline-flex; align-items: center; gap: 6px; padding: 4px 10px; border-radius: 999px; background: #dcfce7; color: #166534; font-size: 12px; font-weight: 500; }
  .status.offline { background: #fee2e2; color: #991b1b; }
  .words { display: grid; grid-template-columns: repeat(3, 1fr); gap: 6px; }
  .word { display: flex; align-items: center; gap: 6px; padding: 6px 8px; background: #f1f5f9; border-radius: 8px; font-family: "JetBrains Mono", ui-monospace, monospace; font-size: 13px; }
  .word .num { color: #64748b; font-size: 11px; min-width: 16px; text-align: right; }
</style>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:opsz,wght,FILL,GRAD@20..48,100..700,0..1,-50..200" />
</head>
<body>
<main>
  <div>
    <h1>Console du nœud</h1>
    <p class="subtitle">Ce nœud mine seulement quand l'opérateur clique. Il mine les transactions en attente. Sans transaction, il n'y a rien à miner, sauf le tout premier bloc.</p>
  </div>

  <section class="card">
    <h2>État du nœud</h2>
    <div class="row"><span class="label">Nœud</span><span class="mono value">${host}:${port}</span></div>
    <div class="row"><span class="label">Adresse de récompense</span></div>
    <div class="mono">${address}</div>
    <div class="row"><span class="label">Solde du nœud</span><span class="mono value" id="balance">…</span></div>
    <div class="row"><span class="label">Hauteur</span><span class="mono value" id="height">#${height}</span></div>
    <div class="row"><span class="label">Transactions en attente</span><span class="mono value" id="mempool">${mempool}</span></div>
  </section>

  <section class="card">
    <h2>Portefeuille du nœud (12 mots)</h2>
    <p class="hint">Restaurez ces 12 mots dans l'interface pour voir les EGC minés. Ne les partagez jamais.</p>
    <div class="words">
      ${words.map((w, i) => `<div class="word"><span class="num">${i + 1}</span>${w}</div>`).join('')}
    </div>
    <div class="links">
      <button class="secondary" type="button" id="copyWords">Copier les 12 mots</button>
      <a class="link" href="${restoreUrl}" target="_blank" rel="noreferrer">
        <span class="material">account_balance_wallet</span> Ouvrir le portefeuille
      </a>
    </div>
  </section>

  <section class="card">
    <h2>Minage</h2>
    <button id="mine" type="button" ${canMine ? '' : 'disabled'}>${label}</button>
    <div id="out" role="status" aria-live="polite"></div>
    <p class="hint">Récompense : 50 EGC + les frais, vers l'adresse du nœud. Si un autre nœud trouve le bloc avant, ce nœud abandonne.</p>
  </section>

  <section class="card">
    <h2>Raccourcis</h2>
    <div class="links">
      <a class="link" href="${walletUrl}" target="_blank" rel="noreferrer">
        <span class="material">account_balance_wallet</span> Voir le portefeuille
      </a>
      <a class="link" href="${blocksUrl}" target="_blank" rel="noreferrer">
        <span class="material">explore</span> Voir les blocs
      </a>
      <a class="link" href="${peersUrl}" target="_blank" rel="noreferrer">
        <span class="material">hub</span> Voir le réseau P2P
      </a>
    </div>
  </section>
</main>
<script>
  const button = document.getElementById('mine');
  const out = document.getElementById('out');
  const mempoolEl = document.getElementById('mempool');
  const heightEl = document.getElementById('height');
  const balanceEl = document.getElementById('balance');
  const address = ${addressJson};
  const mnemonic = ${mnemonicJson};

  async function refreshBalance() {
    if (!address || address === 'aucune') return;
    try {
      const response = await fetch('/operator/' + encodeURIComponent(address) + '/balance');
      if (!response.ok) return;
      const data = await response.json();
      const egc = (data.balance || 0) / 100000000;
      balanceEl.textContent = egc.toLocaleString('fr-FR', { maximumFractionDigits: 8 }) + ' EGC';
    } catch (error) {
      // Keep the previous value.
    }
  }

  async function refresh() {
    try {
      const [transactions, latest] = await Promise.all([
        fetch('/blockchain/transactions').then((response) => response.json()),
        fetch('/blockchain/blocks/latest').then((response) => response.json())
      ]);
      mempoolEl.textContent = transactions.length;
      if (latest && typeof latest.index === 'number') heightEl.textContent = '#' + latest.index;
      const canMine = transactions.length > 0 || (latest && latest.index === 0);
      button.disabled = !canMine;
      button.textContent = latest && latest.index === 0
        ? 'Miner le bloc de départ'
        : canMine ? 'Miner maintenant' : 'Rien à miner';
    } catch (error) {
      // The node is busy or stopped: keep the current state.
    }
    void refreshBalance();
  }

  document.getElementById('copyWords').addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(mnemonic);
    } catch (error) {
      // ignore
    }
  });

  button.addEventListener('click', async () => {
    button.disabled = true;
    out.textContent = 'Calcul du nonce…';
    try {
      const response = await fetch('/miner/mine', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: '{}'
      });
      const text = await response.text();
      if (!response.ok) {
        throw new Error(response.status === 409
          ? 'Un autre nœud a miné ce bloc avant vous, ou rien n’attend.'
          : text);
      }
      const block = JSON.parse(text);
      out.textContent = 'Bloc #' + block.index + ' ajouté. Nonce ' + block.nonce + '. '
        + block.transactions.length + ' transaction(s).';
      setTimeout(() => location.reload(), 1200);
    } catch (error) {
      out.textContent = 'Échec : ' + error.message;
      button.disabled = false;
    }
  });

  void refresh();
  void refreshBalance();
  setInterval(refresh, 4000);
</script>
</body>
</html>`;
}

module.exports = { renderMinerPage };
