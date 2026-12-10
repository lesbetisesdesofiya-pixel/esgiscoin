"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { useApp } from "@/components/AppProvider";
import { isLocalNode } from "@/lib/api";
import {
  formatDate,
  formatEGC,
  formatSignedEGC,
  shortHash,
  type WalletTx,
} from "@/lib/types";

type Filter = "all" | "received" | "sent" | "reward";

const FILTERS: { id: Filter; label: string }[] = [
  { id: "all", label: "Toutes" },
  { id: "received", label: "Reçues" },
  { id: "sent", label: "Envoyées" },
  { id: "reward", label: "Récompenses" },
];

function TxBadge({ tx }: { tx: WalletTx }) {
  if (tx.kind === "reward") {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-info-container text-on-info-container text-xs font-medium">
        <span className="material-symbols-outlined text-sm" aria-hidden="true">
          bolt
        </span>
        Récompense
      </span>
    );
  }
  if (tx.kind === "fee") {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-surface-container text-on-surface text-xs font-medium">
        <span className="material-symbols-outlined text-sm" aria-hidden="true">
          receipt_long
        </span>
        Frais
      </span>
    );
  }
  if (tx.kind === "sent") {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-surface-container text-on-surface text-xs font-medium">
        <span className="material-symbols-outlined text-sm" aria-hidden="true">
          north_east
        </span>
        Envoyée
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-success-container text-on-success-container text-xs font-medium">
      <span className="material-symbols-outlined text-sm" aria-hidden="true">
        south_west
      </span>
      Reçue
    </span>
  );
}

export default function WalletPage() {
  const {
    wallet,
    wallets,
    address,
    balance,
    txs,
    totals,
    blocks,
    mempool,
    loading,
    lastSync,
    notify,
    refresh,
    selectAddress,
    selectWallet,
    requestFaucet,
    nodeUrl,
  } = useApp();
  const [filter, setFilter] = useState<Filter>("all");
  const [showWallets, setShowWallets] = useState(false);

  const filtered = useMemo(() => {
    if (filter === "all") return txs;
    if (filter === "reward") return txs.filter((tx) => tx.kind === "reward");
    return txs.filter((tx) => tx.kind === filter);
  }, [txs, filter]);

  const copy = async (value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      notify("success", "Copié dans le presse-papiers.");
    } catch {
      notify("error", "Copie impossible : autorisez le presse-papiers.");
    }
  };

  return (
    <main className="flex-1 w-full max-w-7xl mx-auto px-4 md:px-6 py-6 md:py-8 flex flex-col gap-6">
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-on-surface">Portefeuille</h1>
          <p className="text-sm text-on-surface-variant">
            Consultez votre solde EGC, choisissez votre adresse et suivez vos transactions.
          </p>
        </div>
        <div className="flex flex-col sm:flex-row sm:items-center gap-2 shrink-0">
          {wallet && wallet.addresses.length > 0 ? (
            <label className="sr-only" htmlFor="address-selector">
              Adresse active
            </label>
          ) : null}
          {wallet && wallet.addresses.length > 1 ? (
            <select
              id="address-selector"
              value={address}
              onChange={(event) => selectAddress(event.target.value)}
              className="px-4 py-2 bg-surface text-on-surface border border-outline-variant rounded-lg text-sm focus:border-primary focus:ring-2 focus:ring-primary-container focus:outline-none"
            >
              {wallet.addresses.map((item, index) => (
                <option key={item} value={item}>
                  Adresse #{index + 1} — {shortHash(item, 6)}
                </option>
              ))}
            </select>
          ) : null}
          <button
            type="button"
            onClick={() => setShowWallets((value) => !value)}
            className="inline-flex items-center justify-center gap-2 px-4 py-2 bg-primary text-on-primary rounded-lg text-sm font-medium hover:bg-on-primary-container focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            <span className="material-symbols-outlined text-lg" aria-hidden="true">
              {wallet ? "swap_horiz" : "add"}
            </span>
            {wallet ? "Changer de portefeuille" : "Créer un portefeuille"}
          </button>
          <Link
            href="/wallet/create"
            className="inline-flex items-center justify-center gap-2 px-4 py-2 bg-surface text-on-surface border border-outline-variant rounded-lg text-sm font-medium hover:bg-surface-container"
          >
            <span className="material-symbols-outlined text-lg" aria-hidden="true">
              add
            </span>
            Nouveau portefeuille
          </Link>
          <Link
            href="/wallet/create?mode=restore"
            className="inline-flex items-center justify-center gap-2 px-4 py-2 bg-surface text-on-surface border border-outline-variant rounded-lg text-sm font-medium hover:bg-surface-container"
          >
            <span className="material-symbols-outlined text-lg" aria-hidden="true">
              key
            </span>
            Restaurer avec 12 mots
          </Link>
        </div>
      </div>

      <div
        role="alert"
        className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 bg-warning-container text-on-warning-container border border-outline-variant rounded-xl"
      >
        <div className="flex items-start sm:items-center gap-2">
          <span className="material-symbols-outlined text-xl shrink-0" aria-hidden="true">
            shield_lock
          </span>
          <span className="text-sm">
            Ne partagez jamais votre phrase secrète. Elle donne un accès total à vos EGC.
          </span>
        </div>
        <Link
          href="/wallet/create?mode=restore"
          className="self-start sm:self-center shrink-0 text-xs font-medium underline hover:no-underline"
        >
          Se connecter avec ma phrase
        </Link>
      </div>

      {showWallets ? (
        <section className="bg-surface border border-outline-variant rounded-xl p-6 shadow-sm flex flex-col gap-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-lg font-semibold text-on-surface">Mes portefeuilles</h2>
            <button
              type="button"
              onClick={() => setShowWallets(false)}
              className="text-xs font-medium text-on-surface-variant hover:text-on-surface"
            >
              Fermer
            </button>
          </div>
          {wallets.length === 0 ? (
            <p className="text-sm text-on-surface-variant">
              Aucun portefeuille enregistré. Créez-en un ou restaurez-le avec vos 12 mots.
            </p>
          ) : (
            <ul className="flex flex-col gap-3">
              {wallets.map((item) => (
                <li
                  key={item.id}
                  className={`border rounded-lg p-4 flex flex-col gap-3 ${
                    wallet?.id === item.id
                      ? "border-primary bg-primary-container/30"
                      : "border-outline-variant"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-on-surface">{item.name}</span>
                    {wallet?.id === item.id ? (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-success-container text-on-success-container text-xs font-medium">
                        Actif
                      </span>
                    ) : null}
                  </div>
                  <div className="font-mono text-xs text-on-surface break-all bg-surface-container-low p-2 rounded">
                    {item.addresses[0] ?? "—"}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard.writeText(item.addresses[0] ?? "");
                        notify("success", "Adresse copiée.");
                      }}
                      className="inline-flex items-center gap-1 px-3 py-1.5 bg-surface text-on-surface border border-outline-variant rounded text-xs font-medium hover:bg-surface-container"
                    >
                      <span className="material-symbols-outlined text-sm" aria-hidden="true">
                        content_copy
                      </span>
                      Copier l’adresse
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard.writeText(item.secret);
                        notify("success", "Phrase copiée.");
                      }}
                      className="inline-flex items-center gap-1 px-3 py-1.5 bg-surface text-on-surface border border-outline-variant rounded text-xs font-medium hover:bg-surface-container"
                    >
                      <span className="material-symbols-outlined text-sm" aria-hidden="true">
                        key
                      </span>
                      Copier les mots
                    </button>
                    {wallet?.id !== item.id ? (
                      <button
                        type="button"
                        onClick={() => {
                          selectWallet(item);
                          setShowWallets(false);
                          notify("success", `Portefeuille « ${item.name} » activé.`);
                        }}
                        className="inline-flex items-center gap-1 px-3 py-1.5 bg-primary text-on-primary rounded text-xs font-medium hover:bg-on-primary-container"
                      >
                        <span className="material-symbols-outlined text-sm" aria-hidden="true">
                          login
                        </span>
                        Se connecter
                      </button>
                    ) : null}
                  </div>
                </li>
              ))}
            </ul>
          )}
          <Link
            href="/wallet/create"
            className="inline-flex items-center gap-2 px-4 py-2 bg-surface text-on-surface border border-outline-variant rounded-lg text-sm font-medium hover:bg-surface-container self-start"
          >
            <span className="material-symbols-outlined text-lg" aria-hidden="true">
              add
            </span>
            Créer un portefeuille
          </Link>
        </section>
      ) : null}

      {!wallet ? (
        <section className="bg-surface border border-outline-variant rounded-xl p-8 flex flex-col items-center text-center gap-4">
          <div className="w-14 h-14 rounded-2xl bg-primary-container text-primary flex items-center justify-center">
            <span className="material-symbols-outlined text-3xl" aria-hidden="true">
              account_balance_wallet
            </span>
          </div>
          <div className="flex flex-col gap-1">
            <h2 className="text-xl font-semibold text-on-surface">Aucun portefeuille sur ce navigateur</h2>
            <p className="text-sm text-on-surface-variant max-w-lg">
              Créez un portefeuille avec une phrase de 12 mots, ou retrouvez le vôtre sur
              n’importe quel nœud EsgisCoin. Vos clés restent sur votre appareil, le nœud ne
              reçoit que la phrase pour signer.
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-2">
            <Link
              href="/wallet/create"
              className="inline-flex items-center gap-2 px-4 py-2 bg-primary text-on-primary rounded-lg text-sm font-medium hover:bg-on-primary-container"
            >
              <span className="material-symbols-outlined text-lg" aria-hidden="true">
                add
              </span>
              Créer un portefeuille
            </Link>
            <Link
              href="/wallet/create?mode=restore"
              className="inline-flex items-center gap-2 px-4 py-2 bg-surface text-on-surface border border-outline-variant rounded-lg text-sm font-medium hover:bg-surface-container"
            >
              <span className="material-symbols-outlined text-lg" aria-hidden="true">
                key
              </span>
              Restaurer avec 12 mots
            </Link>
          </div>
        </section>
      ) : (
        <>
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
            <article className="lg:col-span-7 bg-surface border border-outline-variant rounded-xl p-6 shadow-sm flex flex-col justify-between gap-6">
              <div className="flex flex-col gap-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-on-surface-variant">
                    {wallet.name}
                  </span>
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-success-container text-on-success-container text-xs font-medium">
                    <span className="material-symbols-outlined text-sm" aria-hidden="true">
                      check_circle
                    </span>
                    Portefeuille actif
                  </span>
                </div>

                <div className="flex flex-col gap-1">
                  <div className="flex items-baseline gap-2">
                    <span className="text-3xl md:text-4xl font-bold text-on-surface tabular-nums">
                      {loading && balance === null ? "…" : formatEGC(balance)}
                    </span>
                    <span className="text-lg font-semibold text-on-surface-variant">EGC</span>
                  </div>
                  <p className="text-xs text-on-surface-variant tabular-nums">
                    Récompense de bloc : +50,00 EGC pour le nœud qui mine • Solde de l’adresse active
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 pt-4 border-t border-outline-variant">
                <div className="flex flex-col gap-1">
                  <span className="text-xs text-on-surface-variant">Total reçu</span>
                  <span className="font-mono text-sm text-on-surface tabular-nums">
                    {formatEGC(totals.received)} EGC
                  </span>
                </div>
                <div className="flex flex-col gap-1">
                  <span className="text-xs text-on-surface-variant">Total envoyé</span>
                  <span className="font-mono text-sm text-on-surface tabular-nums">
                    {formatEGC(totals.sent)} EGC
                  </span>
                </div>
                <div className="col-span-2 sm:col-span-1 flex flex-col gap-1">
                  <span className="text-xs text-on-surface-variant">Transactions</span>
                  <span className="font-mono text-sm text-on-surface tabular-nums">
                    {totals.count} confirmées
                    {totals.pending > 0 ? ` • ${totals.pending} en attente` : ""}
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <Link
                  href="/transfer"
                  className="inline-flex items-center gap-2 px-4 py-2 bg-primary text-on-primary rounded-lg text-sm font-medium hover:bg-on-primary-container"
                >
                  <span className="material-symbols-outlined text-lg" aria-hidden="true">
                    send
                  </span>
                  Transférer des EGC
                </Link>
                <button
                  type="button"
                  onClick={() => copy(address)}
                  className="inline-flex items-center gap-2 px-4 py-2 bg-surface text-on-surface border border-outline-variant rounded-lg text-sm font-medium hover:bg-surface-container"
                >
                  <span className="material-symbols-outlined text-lg" aria-hidden="true">
                    content_copy
                  </span>
                  Copier l’adresse
                </button>
                {isLocalNode(nodeUrl) ? (
                  <a
                    href={`${nodeUrl}/miner`}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-2 px-4 py-2 bg-surface text-on-surface border border-outline-variant rounded-lg text-sm font-medium hover:bg-surface-container"
                  >
                    <span className="material-symbols-outlined text-lg" aria-hidden="true">
                      terminal
                    </span>
                    Miner sur ce nœud
                  </a>
                ) : null}
              </div>
            </article>

            <article className="lg:col-span-5 bg-surface border border-outline-variant rounded-xl p-6 shadow-sm flex flex-col justify-between gap-4">
              <header className="flex items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-semibold text-on-surface">Adresse publique</h2>
                  <p className="text-xs text-on-surface-variant">
                    Partagez-la pour recevoir des EGC
                  </p>
                </div>
                <span className="inline-flex items-center px-2 py-0.5 rounded bg-surface-container text-on-surface-variant text-xs font-medium">
                  Ed25519
                </span>
              </header>

              <div className="p-4 bg-surface-container-low border border-outline-variant rounded font-mono text-xs text-on-surface break-all">
                {address || "Aucune adresse"}
              </div>

              <button
                type="button"
                onClick={() => copy(address)}
                className="inline-flex items-center justify-center gap-1 px-4 py-2 bg-surface text-primary border border-outline-variant rounded-lg text-xs font-medium hover:bg-primary-container"
              >
                <span className="material-symbols-outlined text-base" aria-hidden="true">
                  content_copy
                </span>
                Copier l’adresse
              </button>

              <div className="pt-2 border-t border-outline-variant flex items-center justify-between text-on-surface-variant">
                <span className="text-xs">Clé dérivée par le nœud à partir de vos 12 mots</span>
                <button
                  type="button"
                  onClick={() => refresh()}
                  className="text-xs font-medium hover:text-on-surface"
                >
                  Actualiser
                </button>
              </div>
            </article>
          </div>

          <section aria-labelledby="tx-history-title" className="bg-surface border border-outline-variant rounded-xl shadow-sm overflow-hidden">
            <div className="p-4 md:p-6 border-b border-outline-variant flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h2 id="tx-history-title" className="text-lg font-semibold text-on-surface">
                  Historique
                </h2>
                <p className="text-xs text-on-surface-variant">
                  Dernières opérations de ce portefeuille • mempool : {mempool.length} tx •{" "}
                  {blocks.length} blocs
                  {lastSync
                    ? ` • vérifié à ${new Date(lastSync).toLocaleTimeString("fr-FR")}`
                    : ""}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-1" role="group" aria-label="Filtrer les transactions">
                {FILTERS.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setFilter(item.id)}
                    aria-pressed={filter === item.id}
                    className={`px-2 py-1 rounded text-xs font-medium ${
                      filter === item.id
                        ? "bg-primary-container text-on-primary-container"
                        : "bg-surface text-on-surface-variant hover:bg-surface-container"
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="w-full overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead className="bg-surface-container-low border-b border-outline-variant">
                  <tr>
                    <th scope="col" className="px-4 py-2 text-xs font-medium text-on-surface-variant">
                      Hash
                    </th>
                    <th scope="col" className="px-4 py-2 text-xs font-medium text-on-surface-variant">
                      Type
                    </th>
                    <th scope="col" className="px-4 py-2 text-xs font-medium text-on-surface-variant">
                      Bloc / Contrepartie
                    </th>
                    <th scope="col" className="px-4 py-2 text-xs font-medium text-on-surface-variant">
                      Horodatage
                    </th>
                    <th scope="col" className="px-4 py-2 text-xs font-medium text-on-surface-variant text-right">
                      Montant
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-outline-variant">
                  {filtered.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="px-4 py-10 text-center text-sm text-on-surface-variant">
                        Aucune transaction pour ce filtre. Recevez des EGC par un transfert.
                      </td>
                    </tr>
                  ) : (
                    filtered.map((tx) => (
                      <tr key={tx.key} className="hover:bg-surface-container-low">
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-1">
                            <span className="font-mono text-xs text-on-surface">
                              {shortHash(tx.hash, 6)}
                            </span>
                            <button
                              type="button"
                              onClick={() => copy(tx.hash)}
                              aria-label={`Copier le hash ${shortHash(tx.hash, 6)}`}
                              className="inline-flex items-center justify-center w-7 h-7 rounded text-on-surface-variant hover:bg-surface-container hover:text-on-surface"
                            >
                              <span className="material-symbols-outlined text-base" aria-hidden="true">
                                content_copy
                              </span>
                            </button>
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <TxBadge tx={tx} />
                        </td>
                        <td className="px-4 py-3 font-mono text-xs text-on-surface-variant">
                          {tx.blockIndex !== null ? (
                            <Link href={`/explorer/${tx.blockIndex}`} className="hover:text-on-surface hover:underline">
                              Bloc #{tx.blockIndex}
                            </Link>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-warning">
                              <span className="material-symbols-outlined text-sm" aria-hidden="true">
                                hourglass_top
                              </span>
                              En attente de minage
                            </span>
                          )}
                          {tx.counterparty ? (
                            <span className="block text-on-surface-variant">
                              {tx.kind === "sent" ? "Vers" : "De"} {shortHash(tx.counterparty, 6)}
                            </span>
                          ) : null}
                        </td>
                        <td className="px-4 py-3 text-xs text-on-surface-variant tabular-nums">
                          {tx.blockIndex === null ? "—" : formatDate(tx.time)}
                        </td>
                        <td
                          className={`px-4 py-3 font-mono text-sm text-right tabular-nums ${
                            tx.amount > 0 ? "text-success" : "text-on-surface"
                          }`}
                        >
                          {formatSignedEGC(tx.amount)} EGC
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}
    </main>
  );
}
