"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useApp } from "@/components/AppProvider";
import { isLocalNode } from "@/lib/api";
import {
  formatDate,
  formatEGC,
  shortHash,
  type Block,
  type Transaction,
} from "@/lib/types";

function timeAgo(timestamp: number, now: number): string {
  const seconds = Math.max(0, Math.floor(now - timestamp));
  if (seconds < 60) return "à l’instant";
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `il y a ${minutes} min`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `il y a ${hours} h`;
  return `il y a ${Math.floor(hours / 24)} j`;
}

function TxBox({ tx }: { tx: Transaction }) {
  const from = tx.data.inputs[0]?.address;
  const to = tx.data.outputs[0]?.address;

  if (tx.type === "regular") {
    const inputAmount = (tx.data.inputs ?? []).reduce((sum, input) => sum + input.amount, 0);
    const outputAmount = tx.data.outputs[0]?.amount ?? 0;

    return (
      <div className="p-2.5 rounded bg-success-container text-on-success-container flex flex-col gap-1">
        <div className="flex items-center justify-between gap-2 font-mono text-xs tabular-nums">
          <span className="inline-flex items-center gap-1 font-medium">
            <span className="material-symbols-outlined text-sm" aria-hidden="true">
              south_west
            </span>
            De
          </span>
          <span>{formatEGC(inputAmount)} EGC</span>
        </div>
        <div className="font-mono text-xs bg-surface text-on-surface px-1.5 py-0.5 rounded truncate">
          {shortHash(from, 5)}
        </div>
        <div className="flex items-center justify-between gap-2 font-mono text-xs tabular-nums pt-1">
          <span className="inline-flex items-center gap-1 font-medium">
            <span className="material-symbols-outlined text-sm" aria-hidden="true">
              north_east
            </span>
            Vers
          </span>
          <span>{formatEGC(outputAmount)} EGC</span>
        </div>
        <div className="font-mono text-xs bg-surface text-on-surface px-1.5 py-0.5 rounded truncate">
          {shortHash(to, 5)}
        </div>
      </div>
    );
  }

  const amount = (tx.data.outputs ?? []).reduce((sum, output) => sum + output.amount, 0);
  const style =
    tx.type === "reward"
      ? "bg-info-container text-on-info-container"
      : "bg-warning-container text-on-warning-container";
  const icon = tx.type === "reward" ? "bolt" : "toll";
  const label = tx.type === "reward" ? "Reward" : "Fee";

  return (
    <div className={`p-2.5 rounded flex flex-col gap-1 ${style}`}>
      <div className="flex items-center justify-between gap-2 font-mono text-xs tabular-nums">
        <span className="inline-flex items-center gap-1 font-medium">
          <span className="material-symbols-outlined text-sm" aria-hidden="true">
            {icon}
          </span>
          {label}
        </span>
        <span>{formatEGC(amount)} EGC</span>
      </div>
      <div className="font-mono text-xs bg-surface text-on-surface px-1.5 py-0.5 rounded truncate">
        → {shortHash(to, 5)}
      </div>
    </div>
  );
}

function BlockCard({
  block,
  isLatest,
  now,
  onCopy,
}: {
  block: Block;
  isLatest: boolean;
  now: number | null;
  onCopy: (hash: string) => void;
}) {
  const isGenesis = block.index === 0;

  return (
    <article
      className={`bg-surface rounded-xl p-4 shadow-sm flex flex-col gap-4 ${
        isLatest ? "border-2 border-primary" : "border border-outline-variant"
      }`}
    >
      <header className="flex flex-col gap-1 pb-3 border-b border-outline-variant">
        <div className="flex items-center justify-between gap-2">
          <Link
            href={`/explorer/${block.index}`}
            className={`text-lg font-semibold tabular-nums hover:underline ${
              isLatest ? "text-primary" : "text-on-surface"
            }`}
          >
            Bloc #{block.index}
          </Link>
          <span className="font-mono text-xs text-on-surface-variant tabular-nums">
            Nonce : {block.nonce.toLocaleString("fr-FR")}
          </span>
        </div>
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs text-on-surface-variant">Hash :</span>
          <button
            type="button"
            onClick={() => onCopy(block.hash)}
            className="inline-flex items-center gap-1 font-mono text-xs text-on-surface bg-surface-container-low hover:bg-surface-container px-1.5 py-0.5 rounded"
          >
            <span>{shortHash(block.hash, 8)}</span>
            <span className="material-symbols-outlined text-sm text-on-surface-variant" aria-hidden="true">
              content_copy
            </span>
          </button>
        </div>
        {!isGenesis ? (
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs text-on-surface-variant">Précédent :</span>
            <span className="font-mono text-xs text-on-surface-variant bg-surface-container-low px-1.5 py-0.5 rounded">
              {shortHash(block.previousHash, 8)}
            </span>
          </div>
        ) : null}
      </header>

      {isGenesis ? (
        <div className="py-6 flex items-center justify-center">
          <span className="text-lg font-semibold text-on-surface-variant">Genesis</span>
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          {block.transactions.map((tx) => (
            <TxBox key={tx.id} tx={tx} />
          ))}
        </div>
      )}

      <footer className="pt-2 border-t border-outline-variant text-center text-xs text-on-surface-variant tabular-nums">
        {formatDate(block.timestamp)}
        {now !== null ? ` • ${timeAgo(block.timestamp, now)}` : ""}
      </footer>
    </article>
  );
}

export default function ExplorerPage() {
  const { blocks, mempool, notify, nodeUrl } = useApp();
  const [query, setQuery] = useState("");
  const [now, setNow] = useState<number | null>(null);

  // Read the clock after mount: the prerender must not freeze a time value.
  useEffect(() => {
    setNow(Date.now() / 1000);
  }, [blocks]);

  const latest = blocks.length ? blocks[blocks.length - 1] : null;

  const filtered = useMemo(() => {
    const value = query.trim().toLowerCase();
    if (!value) return blocks;

    return blocks.filter(
      (block) =>
        String(block.index) === value ||
        block.hash.toLowerCase().includes(value) ||
        block.previousHash.toLowerCase().includes(value) ||
        block.transactions.some(
          (tx) =>
            (tx.data.outputs ?? []).some((output) =>
              output.address.toLowerCase().includes(value),
            ) ||
            (tx.data.inputs ?? []).some((input) =>
              input.address.toLowerCase().includes(value),
            ),
        ),
    );
  }, [blocks, query]);

  const copy = async (value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      notify("success", "Hash copié dans le presse-papiers.");
    } catch {
      notify("error", "Copie impossible : autorisez le presse-papiers.");
    }
  };

  return (
    <main className="flex-1 w-full max-w-7xl mx-auto px-4 md:px-6 py-6 md:py-8 flex flex-col gap-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-outline-variant">
        <div>
          <h1 className="text-2xl font-semibold text-on-surface">Explorateur de blocs</h1>
          <p className="text-sm text-on-surface-variant">
            Chaîne complète du bloc Genesis (#0) au dernier bloc miné (#
            {latest ? latest.index : 0}) avec transactions intégrées.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center gap-4">
          <label className="relative w-full sm:w-72 flex items-center">
            <span className="sr-only">Rechercher un bloc</span>
            <span
              className="material-symbols-outlined text-lg text-on-surface-variant absolute left-3 pointer-events-none"
              aria-hidden="true"
            >
              search
            </span>
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Hash, hauteur ou adresse…"
              className="w-full pl-10 pr-3 py-2 bg-surface text-on-surface placeholder:text-on-surface-variant border border-outline-variant rounded-lg text-sm focus:border-primary focus:ring-2 focus:ring-primary-container focus:outline-none"
            />
          </label>

          <div className="inline-flex items-center border border-outline-variant rounded-lg overflow-hidden self-start sm:self-center shrink-0">
            <span className="px-2 py-1 bg-surface-container-low text-on-surface-variant text-xs font-medium">
              Type
            </span>
            <span className="inline-flex items-center gap-1 px-2 py-1 bg-success-container text-on-success-container text-xs font-medium">
              <span className="material-symbols-outlined text-sm" aria-hidden="true">
                swap_horiz
              </span>
              Regular
            </span>
            <span className="inline-flex items-center gap-1 px-2 py-1 bg-warning-container text-on-warning-container text-xs font-medium">
              <span className="material-symbols-outlined text-sm" aria-hidden="true">
                toll
              </span>
              Fee
            </span>
            <span className="inline-flex items-center gap-1 px-2 py-1 bg-info-container text-on-info-container text-xs font-medium">
              <span className="material-symbols-outlined text-sm" aria-hidden="true">
                bolt
              </span>
              Reward
            </span>
          </div>
        </div>
      </div>

      {mempool.length > 0 ? (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-3 bg-warning-container text-on-warning-container border border-outline-variant rounded-lg text-sm">
          <span>
            {mempool.length} transaction{mempool.length > 1 ? "s" : ""} en attente d’un bloc.
          </span>
          {isLocalNode(nodeUrl) ? (
            <a
              href={`${nodeUrl}/miner`}
              target="_blank"
              rel="noreferrer"
              className="self-start sm:self-center text-xs font-medium underline"
            >
              Miner sur ce nœud
            </a>
          ) : null}
        </div>
      ) : null}

      {filtered.length === 0 ? (
        <p className="p-10 text-center text-sm text-on-surface-variant bg-surface border border-outline-variant rounded-xl">
          Aucun bloc ne correspond à cette recherche.
        </p>
      ) : (
        <section
          aria-label="Blocs de la blockchain"
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 items-start"
        >
          {filtered.map((block) => (
            <BlockCard
              key={block.hash}
              block={block}
              isLatest={latest !== null && block.index === latest.index}
              now={now}
              onCopy={copy}
            />
          ))}
        </section>
      )}
    </main>
  );
}
