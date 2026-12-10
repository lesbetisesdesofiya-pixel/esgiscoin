"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useApp } from "@/components/AppProvider";
import { formatDate, formatEGC, shortHash, type Block } from "@/lib/types";

function minerOf(block: Block): string | null {
  const reward = (block.transactions ?? []).find((tx) => tx.type === "reward");
  return reward?.data.outputs[0]?.address ?? null;
}

export default function MiningPage() {
  const { nodeUrl, blocks, mempool, connected } = useApp();
  const [now, setNow] = useState<number | null>(null);

  // Read the clock after mount: the prerender must not freeze a time value.
  useEffect(() => {
    setNow(Date.now() / 1000);
  }, [blocks]);

  const chain = blocks.filter((block) => block.index > 0);
  const latest = blocks.length ? blocks[blocks.length - 1] : null;
  const height = latest ? latest.index + 1 : 0;

  const recent = blocks.slice(-10);
  const intervals = recent
    .slice(1)
    .map((block, index) => block.timestamp - recent[index].timestamp)
    .filter((seconds) => seconds > 0);
  const averageDelay = intervals.length
    ? intervals.reduce((sum, value) => sum + value, 0) / intervals.length
    : null;

  const blocksLastTenMinutes =
    now === null ? null : chain.filter((block) => block.timestamp >= now - 600).length;
  const lastBlocks = [...chain].reverse().slice(0, 8);

  return (
    <main className="flex-1 w-full max-w-6xl mx-auto px-4 md:px-6 py-6 md:py-8 flex flex-col gap-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex flex-col gap-2">
          <h1 className="text-2xl font-semibold text-on-surface">Minage</h1>
          <p className="text-sm text-on-surface-variant max-w-3xl">
            Ce sont les nœuds qui minent. Votre portefeuille ne mine pas : il envoie des
            transactions et attend qu’un nœud les mette dans un bloc. L’opérateur du nœud clique
            pour miner, et seulement si une transaction attend. Le premier qui trouve le bloc
            reçoit 50 EGC et les frais.
          </p>
        </div>
        <a
          href={`${nodeUrl}/miner`}
          target="_blank"
          rel="noreferrer"
          className="shrink-0 inline-flex items-center gap-2 px-4 py-2 bg-primary text-on-primary rounded-lg text-sm font-medium hover:bg-on-primary-container"
        >
          <span className="material-symbols-outlined text-lg" aria-hidden="true">
            terminal
          </span>
          Console du nœud
        </a>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Link
          href="/"
          className="inline-flex items-center gap-2 px-3 py-1.5 bg-surface text-on-surface border border-outline-variant rounded-lg text-sm font-medium hover:bg-surface-container"
        >
          <span className="material-symbols-outlined text-base" aria-hidden="true">
            account_balance_wallet
          </span>
          Portefeuille
        </Link>
        <Link
          href="/explorer"
          className="inline-flex items-center gap-2 px-3 py-1.5 bg-surface text-on-surface border border-outline-variant rounded-lg text-sm font-medium hover:bg-surface-container"
        >
          <span className="material-symbols-outlined text-base" aria-hidden="true">
            explore
          </span>
          Voir les blocs
        </Link>
        <Link
          href="/peers"
          className="inline-flex items-center gap-2 px-3 py-1.5 bg-surface text-on-surface border border-outline-variant rounded-lg text-sm font-medium hover:bg-surface-container"
        >
          <span className="material-symbols-outlined text-base" aria-hidden="true">
            hub
          </span>
          Réseau P2P
        </Link>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="flex flex-col gap-1 p-4 bg-surface border border-outline-variant rounded-xl">
          <span className="text-xs text-on-surface-variant">Hauteur du réseau</span>
          <span className="font-mono text-xl font-semibold text-on-surface tabular-nums">
            #{latest ? latest.index : "—"}
          </span>
          <span className="text-xs text-on-surface-variant">
            {height ? `Prochain bloc : #${height}` : "Aucun bloc"}
          </span>
        </div>
        <div className="flex flex-col gap-1 p-4 bg-surface border border-outline-variant rounded-xl">
          <span className="text-xs text-on-surface-variant">Blocs sur 10 minutes</span>
          <span className="font-mono text-xl font-semibold text-on-surface tabular-nums">
            {blocksLastTenMinutes ?? "—"}
          </span>
          <span className="text-xs text-on-surface-variant">D’après les horodatages</span>
        </div>
        <div className="flex flex-col gap-1 p-4 bg-surface border border-outline-variant rounded-xl">
          <span className="text-xs text-on-surface-variant">Délai moyen</span>
          <span className="font-mono text-xl font-semibold text-on-surface tabular-nums">
            {averageDelay === null ? "—" : `${Math.round(averageDelay)} s`}
          </span>
          <span className="text-xs text-on-surface-variant">10 derniers blocs</span>
        </div>
        <div className="flex flex-col gap-1 p-4 bg-surface border border-outline-variant rounded-xl">
          <span className="text-xs text-on-surface-variant">Mempool</span>
          <span className="font-mono text-xl font-semibold text-on-surface tabular-nums">
            {mempool.length} tx
          </span>
          <span className="text-xs text-on-surface-variant">Attendent un bloc</span>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <section className="lg:col-span-8 bg-surface border border-outline-variant rounded-xl shadow-sm overflow-hidden">
          <header className="p-4 border-b border-outline-variant flex items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-on-surface">Qui a trouvé le bloc</h2>
            <span className="font-mono text-xs text-on-surface-variant">
              {nodeUrl.replace(/^https?:\/\//, "")}
            </span>
          </header>

          {lastBlocks.length === 0 ? (
            <p className="p-6 text-sm text-on-surface-variant">
              Aucun bloc miné pour l’instant. Le nœud cherche un nonce. Patientez : la page se met
              à jour toutes les 5 secondes.
            </p>
          ) : (
            <ul className="divide-y divide-outline-variant">
              {lastBlocks.map((block) => {
                const miner = minerOf(block);
                const transactions = block.transactions.length;
                return (
                  <li key={block.hash} className="p-4 flex flex-col gap-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-mono text-sm font-semibold text-on-surface">
                        #{block.index}
                      </span>
                      <span className="text-xs text-on-surface-variant tabular-nums">
                        {formatDate(block.timestamp)}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-on-surface-variant">
                      <span>
                        Miné par{" "}
                        <span className="font-mono text-on-surface">
                          {miner ? shortHash(miner, 8) : "—"}
                        </span>
                      </span>
                      <span className="font-mono">{block.nonce} nonce</span>
                      <span>
                        {transactions} tx · {formatEGC(5000000000)} EGC de récompense
                      </span>
                    </div>
                    <span className="font-mono text-xs text-on-surface-variant break-all">
                      {block.hash}
                    </span>
                  </li>
                );
              })}
            </ul>
          )}

          <p className="p-4 border-t border-outline-variant text-xs text-on-surface-variant">
            Avec plusieurs nœuds, celui qui trouve le bloc en premier le diffuse aux autres. Le
            réseau garde la chaîne la plus longue. Le bouton « Miner » se trouve sur la console du
            nœud, pas dans cette interface.
          </p>
        </section>

        <aside className="lg:col-span-4 bg-surface border border-outline-variant rounded-xl shadow-sm overflow-hidden">
          <header className="p-4 border-b border-outline-variant flex items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-on-surface">Transactions en attente</h2>
            <span className="text-xs text-on-surface-variant tabular-nums">{mempool.length}</span>
          </header>
          {mempool.length === 0 ? (
            <p className="p-6 text-sm text-on-surface-variant">
              Le mempool est vide. Le prochain bloc ne contiendra que la récompense du nœud.
            </p>
          ) : (
            <ul className="divide-y divide-outline-variant">
              {mempool.map((tx) => (
                <li key={tx.id} className="p-4 flex flex-col gap-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs text-on-surface">{shortHash(tx.id, 6)}</span>
                    <span className="inline-flex items-center px-2 py-0.5 rounded bg-warning-container text-on-warning-container text-xs font-medium">
                      en attente
                    </span>
                  </div>
                  <span className="text-xs text-on-surface-variant">
                    Vers {shortHash(tx.data.outputs[0]?.address, 5)}
                  </span>
                  <span className="font-mono text-xs text-on-surface tabular-nums">
                    {formatEGC(tx.data.outputs[0]?.amount ?? 0)} EGC
                  </span>
                </li>
              ))}
            </ul>
          )}
          <div className="p-4 border-t border-outline-variant text-xs text-on-surface-variant flex flex-col gap-1">
            <span>Nœud connecté : {connected === true ? "oui" : "non"}</span>
            <span>Récompense par bloc : {formatEGC(5000000000)} EGC</span>
            <span>Dernier hash : {shortHash(latest?.hash, 6)}</span>
          </div>
        </aside>
      </div>
    </main>
  );
}
