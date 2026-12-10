"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useApp } from "@/components/AppProvider";
import * as api from "@/lib/api";
import {
  formatDate,
  formatEGC,
  shortHash,
  type Block,
  type Transaction,
} from "@/lib/types";

function TxRow({ tx }: { tx: Transaction }) {
  const from = tx.data.inputs[0]?.address;
  const to = tx.data.outputs[0]?.address;
  const inputAmount = (tx.data.inputs ?? []).reduce(
    (sum, input) => sum + input.amount,
    0,
  );
  const outputAmount = tx.data.outputs[0]?.amount ?? 0;

  const style =
    tx.type === "reward"
      ? "bg-info-container text-on-info-container"
      : tx.type === "fee"
        ? "bg-warning-container text-on-warning-container"
        : "bg-success-container text-on-success-container";
  const icon =
    tx.type === "reward" ? "bolt" : tx.type === "fee" ? "toll" : "swap_horiz";
  const label =
    tx.type === "reward"
      ? "Reward"
      : tx.type === "fee"
        ? "Fee"
        : "Regular";

  return (
    <li className={`rounded-lg p-3 flex flex-col gap-2 ${style}`}>
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1 text-xs font-semibold">
          <span className="material-symbols-outlined text-sm" aria-hidden="true">
            {icon}
          </span>
          {label}
        </span>
        <span className="font-mono text-xs tabular-nums">
          {tx.type === "regular"
            ? `${formatEGC(inputAmount)} → ${formatEGC(outputAmount)} EGC`
            : `${formatEGC(
                (tx.data.outputs ?? []).reduce((s, o) => s + o.amount, 0),
              )} EGC`}
        </span>
      </div>
      {tx.type === "regular" ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs font-mono">
          <div className="flex flex-col gap-0.5">
            <span className="text-on-surface-variant">De</span>
            <span className="bg-surface text-on-surface px-1.5 py-0.5 rounded truncate">
              {shortHash(from, 6)}
            </span>
          </div>
          <div className="flex flex-col gap-0.5">
            <span className="text-on-surface-variant">Vers</span>
            <span className="bg-surface text-on-surface px-1.5 py-0.5 rounded truncate">
              {shortHash(to, 6)}
            </span>
          </div>
        </div>
      ) : (
        <div className="text-xs font-mono">
          <span className="text-on-surface-variant">Vers </span>
          <span className="bg-surface text-on-surface px-1.5 py-0.5 rounded">
            {shortHash(to, 6)}
          </span>
        </div>
      )}
      <div className="text-xs font-mono text-on-surface-variant break-all">
        tx {shortHash(tx.id, 8)}
      </div>
    </li>
  );
}

function relativeTime(now: number, timestamp: number): string {
  const diff = Math.max(0, now - timestamp);
  if (diff < 60) return "à l'instant";
  if (diff < 3600) return `il y a ${Math.floor(diff / 60)} min`;
  if (diff < 86400) return `il y a ${Math.floor(diff / 3600)} h`;
  return `il y a ${Math.floor(diff / 86400)} j`;
}

function minerOf(block: Block): string | null {
  const reward = (block.transactions ?? []).find((tx) => tx.type === "reward");
  return reward?.data.outputs[0]?.address ?? null;
}

function rewardAmount(block: Block): number {
  return (block.transactions ?? [])
    .filter((tx) => tx.type === "reward")
    .reduce(
      (sum, tx) =>
        sum + (tx.data.outputs ?? []).reduce((s, o) => s + o.amount, 0),
      0,
    );
}

function feeAmount(block: Block): number {
  return (block.transactions ?? [])
    .filter((tx) => tx.type === "fee")
    .reduce(
      (sum, tx) =>
        sum + (tx.data.outputs ?? []).reduce((s, o) => s + o.amount, 0),
      0,
    );
}

export default function BlockDetailClient({ id }: { id: string }) {
  const { blocks, nodeUrl, notify } = useApp();
  const [block, setBlock] = useState<Block | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [now, setNow] = useState<number | null>(null);

  useEffect(() => {
    setNow(Date.now() / 1000);
  }, [block]);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      setLoading(true);
      setError(null);
      const found =
        blocks.find((b) => b.hash === id) ??
        blocks.find((b) => String(b.index) === String(id));
      if (found) {
        if (!cancelled) {
          setBlock(found);
          setLoading(false);
        }
        return;
      }
      try {
        const fetched = await api.getBlockById(nodeUrl, id);
        if (!cancelled) setBlock(fetched);
      } catch (cause) {
        if (!cancelled) {
          setError(
            cause instanceof Error ? cause.message : "Bloc introuvable.",
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    void load();
    return () => {
      cancelled = true;
    };
  }, [id, blocks, nodeUrl]);

  const copy = async (value: string, label = "Copié dans le presse-papiers.") => {
    try {
      await navigator.clipboard.writeText(value);
      notify("success", label);
    } catch {
      notify("error", "Copie impossible : autorisez le presse-papiers.");
    }
  };

  const isGenesis = block?.index === 0;
  const prev = block && block.index > 0 ? block.index - 1 : null;
  const next = block
    ? blocks.find((b) => b.index === block.index + 1)?.index ?? null
    : null;
  const miner = block ? minerOf(block) : null;
  const rewards = block ? rewardAmount(block) : 0;
  const fees = block ? feeAmount(block) : 0;

  return (
    <main className="flex-1 w-full max-w-5xl mx-auto px-4 md:px-6 py-6 md:py-8 flex flex-col gap-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <Link
          href="/explorer"
          className="inline-flex items-center gap-1 text-sm text-on-surface-variant hover:text-on-surface"
        >
          <span className="material-symbols-outlined text-base" aria-hidden="true">
            arrow_back
          </span>
          Retour à l&apos;explorateur
        </Link>
        <div className="flex items-center gap-2">
          {prev !== null ? (
            <Link
              href={`/explorer/${prev}`}
              className="inline-flex items-center gap-1 px-3 py-1.5 bg-surface text-on-surface border border-outline-variant rounded-lg text-xs font-medium hover:bg-surface-container"
            >
              <span className="material-symbols-outlined text-base" aria-hidden="true">
                chevron_left
              </span>
              Bloc #{prev}
            </Link>
          ) : null}
          {next !== null ? (
            <Link
              href={`/explorer/${next}`}
              className="inline-flex items-center gap-1 px-3 py-1.5 bg-surface text-on-surface border border-outline-variant rounded-lg text-xs font-medium hover:bg-surface-container"
            >
              Bloc #{next}
              <span className="material-symbols-outlined text-base" aria-hidden="true">
                chevron_right
              </span>
            </Link>
          ) : null}
        </div>
      </div>

      {loading ? (
        <p className="text-sm text-on-surface-variant">Chargement du bloc…</p>
      ) : error ? (
        <p role="alert" className="text-sm text-error">
          {error}
        </p>
      ) : !block ? (
        <p className="text-sm text-on-surface-variant">Bloc introuvable.</p>
      ) : (
        <>
          <header className="flex flex-col gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-2xl font-semibold text-on-surface">
                {isGenesis ? "Bloc Genesis" : `Bloc #${block.index}`}
              </h1>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-success-container text-on-success-container text-xs font-medium">
                <span className="material-symbols-outlined text-sm" aria-hidden="true">
                  verified
                </span>
                Validé (PoW SHA-256)
              </span>
            </div>
            <p className="text-sm text-on-surface-variant tabular-nums">
              Miné le {formatDate(block.timestamp)}
              {now !== null ? ` • ${relativeTime(now, block.timestamp)}` : ""}
            </p>
          </header>

          <section className="bg-surface border border-outline-variant rounded-xl p-5 shadow-sm flex flex-col gap-4">
            <h2 className="text-sm font-semibold text-on-surface">
              En-tête cryptographique
            </h2>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
              <div className="flex flex-col gap-1 p-3 rounded-lg bg-surface-container-low border border-outline-variant">
                <span className="text-xs text-on-surface-variant">Hash du bloc</span>
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-xs text-on-surface break-all">
                    {block.hash}
                  </span>
                  <button
                    type="button"
                    onClick={() => copy(block.hash, "Hash copié dans le presse-papiers.")}
                    className="shrink-0 inline-flex items-center justify-center w-8 h-8 rounded border border-outline-variant bg-surface hover:bg-surface-container text-on-surface-variant"
                    aria-label="Copier le hash du bloc"
                  >
                    <span className="material-symbols-outlined text-base" aria-hidden="true">
                      content_copy
                    </span>
                  </button>
                </div>
              </div>

              {!isGenesis ? (
                <div className="flex flex-col gap-1 p-3 rounded-lg bg-surface-container-low border border-outline-variant">
                  <span className="text-xs text-on-surface-variant">
                    Hash du bloc précédent
                  </span>
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs text-primary break-all">
                      {block.previousHash}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        copy(block.previousHash, "Hash précédent copié dans le presse-papiers.")
                      }
                      className="shrink-0 inline-flex items-center justify-center w-8 h-8 rounded border border-outline-variant bg-surface hover:bg-surface-container text-on-surface-variant"
                      aria-label="Copier le hash précédent"
                    >
                      <span className="material-symbols-outlined text-base" aria-hidden="true">
                        content_copy
                      </span>
                    </button>
                  </div>
                </div>
              ) : null}
            </div>

            <dl className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 pt-2 border-t border-outline-variant">
              <div className="flex flex-col gap-1">
                <dt className="text-xs text-on-surface-variant">Hauteur</dt>
                <dd className="font-mono text-sm text-on-surface tabular-nums">
                  #{block.index}
                </dd>
              </div>
              <div className="flex flex-col gap-1">
                <dt className="text-xs text-on-surface-variant">Nonce (PoW)</dt>
                <dd className="font-mono text-sm text-on-surface tabular-nums">
                  {block.nonce.toLocaleString("fr-FR")}
                </dd>
              </div>
              <div className="flex flex-col gap-1">
                <dt className="text-xs text-on-surface-variant">Transactions</dt>
                <dd className="font-mono text-sm text-on-surface tabular-nums">
                  {block.transactions.length}
                </dd>
              </div>
              <div className="flex flex-col gap-1">
                <dt className="text-xs text-on-surface-variant">Mineur</dt>
                <dd className="font-mono text-xs text-on-surface truncate">
                  {miner ? shortHash(miner, 6) : "—"}
                </dd>
              </div>
              <div className="flex flex-col gap-1">
                <dt className="text-xs text-on-surface-variant">Récompense</dt>
                <dd className="font-mono text-sm text-on-surface tabular-nums">
                  {formatEGC(rewards)} EGC
                </dd>
              </div>
              <div className="flex flex-col gap-1">
                <dt className="text-xs text-on-surface-variant">Frais collectés</dt>
                <dd className="font-mono text-sm text-on-surface tabular-nums">
                  {formatEGC(fees)} EGC
                </dd>
              </div>
            </dl>
          </section>

          <section className="flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-on-surface">
                Transactions du bloc
              </h2>
              <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-surface-container text-on-surface-variant text-xs tabular-nums">
                {block.transactions.length}
              </span>
            </div>
            {isGenesis ? (
              <p className="text-sm text-on-surface-variant bg-surface border border-outline-variant rounded-xl p-6 text-center">
                Bloc Genesis : aucune transaction.
              </p>
            ) : block.transactions.length === 0 ? (
              <p className="text-sm text-on-surface-variant bg-surface border border-outline-variant rounded-xl p-6 text-center">
                Aucune transaction dans ce bloc.
              </p>
            ) : (
              <ul className="flex flex-col gap-2">
                {block.transactions.map((tx) => (
                  <TxRow key={tx.id} tx={tx} />
                ))}
              </ul>
            )}
          </section>

          <details className="bg-surface border border-outline-variant rounded-xl shadow-sm">
            <summary className="px-5 py-3 cursor-pointer flex items-center justify-between font-medium text-sm text-on-surface select-none">
              <span className="inline-flex items-center gap-2">
                <span className="material-symbols-outlined text-base text-on-surface-variant" aria-hidden="true">
                  data_object
                </span>
                Données brutes du bloc (JSON)
              </span>
              <span className="text-xs text-on-surface-variant">Afficher / Masquer</span>
            </summary>
            <div className="px-5 pb-5 pt-2 border-t border-outline-variant">
              <pre className="p-3 rounded bg-surface-container-low border border-outline-variant font-mono text-xs text-on-surface overflow-x-auto">
                {JSON.stringify(block, null, 2)}
              </pre>
            </div>
          </details>
        </>
      )}
    </main>
  );
}