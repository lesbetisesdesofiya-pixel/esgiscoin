"use client";

import Link from "next/link";
import { useState } from "react";
import { useApp } from "@/components/AppProvider";
import { isLocalNode } from "@/lib/api";
import {
  SATOSHIS_PER_COIN,
  formatEGC,
  shortHash,
  type Transaction,
} from "@/lib/types";

const FEE = 1;

type Step = 1 | 2 | 3;

function toSatoshis(raw: string): number | null {
  const cleaned = raw.replace(/\s/g, "").replace(",", ".");
  if (!/^\d*(\.\d{0,8})?$/.test(cleaned) || cleaned === "" || cleaned === ".") {
    return null;
  }
  const value = Number(cleaned);
  if (!Number.isFinite(value) || value <= 0) return null;
  return Math.round(value * SATOSHIS_PER_COIN);
}

export default function TransferPage() {
  const { wallet, address, balance, mempool, transfer, notify, selectAddress, nodeUrl } = useApp();
  const [step, setStep] = useState<Step>(1);
  const [from, setFrom] = useState(address);
  const [to, setTo] = useState("");
  const [amount, setAmount] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [sent, setSent] = useState<Transaction | null>(null);

  const sender = from || address;
  const satoshis = toSatoshis(amount);
  const sourceBalance = sender ? balance : null;
  const total = satoshis === null ? null : satoshis + FEE;
  const insufficient =
    total !== null && sourceBalance !== null && total > sourceBalance;

  if (!wallet) {
    return (
      <main className="flex-1 w-full max-w-3xl mx-auto px-4 md:px-6 py-10">
        <section className="bg-surface border border-outline-variant rounded-xl p-8 flex flex-col items-center text-center gap-4">
          <span className="material-symbols-outlined text-4xl text-primary" aria-hidden="true">
            account_balance_wallet
          </span>
          <h1 className="text-xl font-semibold text-on-surface">Aucun portefeuille actif</h1>
          <p className="text-sm text-on-surface-variant max-w-md">
            Créez ou restaurez un portefeuille pour signer un transfert.
          </p>
          <Link
            href="/wallet/create"
            className="inline-flex items-center gap-2 px-4 py-2 bg-primary text-on-primary rounded-lg text-sm font-medium"
          >
            Créer un portefeuille
          </Link>
        </section>
      </main>
    );
  }

  const goReview = (event: React.FormEvent) => {
    event.preventDefault();
    setError("");
    if (!to.trim()) {
      setError("Entrez l’adresse du destinataire.");
      return;
    }
    if (to.trim() === sender) {
      setError("Le destinataire doit être une autre adresse.");
      return;
    }
    if (satoshis === null) {
      setError("Entrez un montant valide, avec au plus 8 décimales.");
      return;
    }
    if (sourceBalance === null) {
      setError("Le solde de cette adresse est encore en cours de lecture.");
      return;
    }
    if (insufficient) {
      setError(
        `Solde insuffisant : ${formatEGC(sourceBalance)} EGC, montant + frais = ${formatEGC(total ?? 0)} EGC.`,
      );
      return;
    }
    setStep(2);
  };

  const send = async () => {
    if (satoshis === null) return;
    setBusy(true);
    setError("");
    try {
      const tx = await transfer({ from: sender, to: to.trim(), amount: satoshis });
      setSent(tx);
      setStep(3);
      notify("success", "Transaction signée et envoyée au mempool.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Transfert impossible.");
    } finally {
      setBusy(false);
    }
  };

  const pending = sent ? mempool.some((tx) => tx.id === sent.id) : false;

  return (
    <main className="flex-1 w-full max-w-5xl mx-auto px-4 md:px-6 py-6 md:py-8 flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-semibold text-on-surface">Transférer des EGC</h1>
        <p className="text-sm text-on-surface-variant">
          Signez un transfert avec votre phrase. Il passe au mempool, puis il attend le prochain
          bloc miné.
        </p>
      </div>

      <ol className="flex flex-wrap items-center gap-2 text-xs" aria-label="Étapes">
        {[
          { id: 1, label: "Détails" },
          { id: 2, label: "Confirmation" },
          { id: 3, label: "Suivi" },
        ].map((item, index) => (
          <li key={item.id} className="flex items-center gap-2">
            <span
              className={`inline-flex items-center justify-center w-6 h-6 rounded-full font-semibold ${
                step >= item.id
                  ? "bg-primary text-on-primary"
                  : "bg-surface-container text-on-surface-variant"
              }`}
              aria-current={step === item.id ? "step" : undefined}
            >
              {item.id}
            </span>
            <span className={step === item.id ? "text-on-surface font-medium" : "text-on-surface-variant"}>
              {item.label}
            </span>
            {index < 2 ? <span className="w-6 h-px bg-outline-variant" aria-hidden="true" /> : null}
          </li>
        ))}
      </ol>

      {step === 1 ? (
        <form
          onSubmit={goReview}
          className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start"
        >
          <div className="lg:col-span-7 bg-surface border border-outline-variant rounded-xl p-6 shadow-sm flex flex-col gap-5">
            <label className="flex flex-col gap-1">
              <span className="text-sm font-medium text-on-surface">Depuis l’adresse</span>
              <select
                value={sender}
                onChange={(event) => {
                  setFrom(event.target.value);
                  selectAddress(event.target.value);
                }}
                className="w-full px-3 py-2 bg-surface text-on-surface border border-outline-variant rounded-lg text-sm focus:border-primary focus:ring-2 focus:ring-primary-container focus:outline-none"
              >
                {wallet.addresses.map((item, index) => (
                  <option key={item} value={item}>
                    Adresse #{index + 1} — {shortHash(item, 6)}
                  </option>
                ))}
              </select>
              <span className="text-xs text-on-surface-variant tabular-nums">
                Solde disponible : {formatEGC(sourceBalance)} EGC
              </span>
            </label>

            <label className="flex flex-col gap-1">
              <span className="text-sm font-medium text-on-surface">Destinataire (adresse)</span>
              <input
                type="text"
                value={to}
                onChange={(event) => setTo(event.target.value)}
                placeholder="Collez l’adresse publique du destinataire"
                spellCheck={false}
                className="w-full px-3 py-2 bg-surface text-on-surface border border-outline-variant rounded-lg font-mono text-xs focus:border-primary focus:ring-2 focus:ring-primary-container focus:outline-none"
              />
            </label>

            <label className="flex flex-col gap-1">
              <span className="text-sm font-medium text-on-surface">Montant</span>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  inputMode="decimal"
                  value={amount}
                  onChange={(event) => setAmount(event.target.value)}
                  placeholder="0,00"
                  className="flex-1 px-3 py-2 bg-surface text-on-surface border border-outline-variant rounded-lg font-mono text-lg focus:border-primary focus:ring-2 focus:ring-primary-container focus:outline-none"
                />
                <span className="px-3 py-2 bg-surface-container rounded-lg font-mono text-sm text-on-surface-variant">
                  EGC
                </span>
              </div>
              <span className="text-xs text-on-surface-variant">
                Frais de réseau : 1 satoshi (0,00000001 EGC). Le nœud ajoute la monnaie rendue.
              </span>
            </label>

            {error ? (
              <p role="alert" className="text-sm text-error">
                {error}
              </p>
            ) : null}

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="submit"
                className="inline-flex items-center gap-2 px-4 py-2 bg-primary text-on-primary rounded-lg text-sm font-medium hover:bg-on-primary-container"
              >
                <span className="material-symbols-outlined text-lg" aria-hidden="true">
                  arrow_forward
                </span>
                Vérifier
              </button>
              <Link href="/" className="text-sm text-on-surface-variant hover:text-on-surface">
                Annuler
              </Link>
            </div>
          </div>

          <aside className="lg:col-span-5 bg-surface border border-outline-variant rounded-xl p-6 shadow-sm flex flex-col gap-3">
            <h2 className="text-sm font-semibold text-on-surface">Récapitulatif</h2>
            <dl className="flex flex-col gap-2 text-sm">
              <div className="flex items-center justify-between gap-2">
                <dt className="text-on-surface-variant">Montant</dt>
                <dd className="font-mono text-on-surface tabular-nums">
                  {satoshis === null ? "—" : `${formatEGC(satoshis)} EGC`}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="text-on-surface-variant">Frais</dt>
                <dd className="font-mono text-on-surface tabular-nums">1 satoshi</dd>
              </div>
              <div className="flex items-center justify-between gap-2 pt-2 border-t border-outline-variant">
                <dt className="font-medium text-on-surface">Débit total</dt>
                <dd className="font-mono font-semibold text-on-surface tabular-nums">
                  {total === null ? "—" : `${formatEGC(total)} EGC`}
                </dd>
              </div>
            </dl>
            <p className="text-xs text-on-surface-variant">
              Une transaction non minée peut être refusée par le nœud. Elle n’est valide qu’après
              son ajout dans un bloc.
            </p>
          </aside>
        </form>
      ) : null}

      {step === 2 ? (
        <section className="bg-surface border border-outline-variant rounded-xl p-6 shadow-sm flex flex-col gap-4">
          <h2 className="text-lg font-semibold text-on-surface">Confirmer le transfert</h2>
          <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
            <div className="flex flex-col gap-1">
              <dt className="text-xs text-on-surface-variant">Depuis</dt>
              <dd className="font-mono text-xs break-all text-on-surface">{sender}</dd>
            </div>
            <div className="flex flex-col gap-1">
              <dt className="text-xs text-on-surface-variant">Vers</dt>
              <dd className="font-mono text-xs break-all text-on-surface">{to.trim()}</dd>
            </div>
            <div className="flex flex-col gap-1">
              <dt className="text-xs text-on-surface-variant">Montant</dt>
              <dd className="font-mono text-on-surface">{formatEGC(satoshis)} EGC</dd>
            </div>
            <div className="flex flex-col gap-1">
              <dt className="text-xs text-on-surface-variant">Frais</dt>
              <dd className="font-mono text-on-surface">1 satoshi</dd>
            </div>
          </dl>

          {error ? (
            <p role="alert" className="text-sm text-error">
              {error}
            </p>
          ) : null}

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={send}
              disabled={busy}
              className="inline-flex items-center gap-2 px-4 py-2 bg-primary text-on-primary rounded-lg text-sm font-medium hover:bg-on-primary-container disabled:opacity-60"
            >
              <span className="material-symbols-outlined text-lg" aria-hidden="true">
                {busy ? "progress_activity" : "send"}
              </span>
              {busy ? "Envoi…" : "Signer et envoyer"}
            </button>
            <button
              type="button"
              onClick={() => setStep(1)}
              disabled={busy}
              className="px-4 py-2 bg-surface text-on-surface border border-outline-variant rounded-lg text-sm font-medium hover:bg-surface-container"
            >
              Modifier
            </button>
          </div>
        </section>
      ) : null}

      {step === 3 && sent ? (
        <section className="bg-surface border border-outline-variant rounded-xl p-6 shadow-sm flex flex-col gap-4">
          <div className="flex items-center gap-3">
            <div
              className={`w-11 h-11 rounded-xl flex items-center justify-center ${
                pending
                  ? "bg-warning-container text-warning"
                  : "bg-success-container text-success"
              }`}
            >
              <span className="material-symbols-outlined text-2xl" aria-hidden="true">
                {pending ? "hourglass_top" : "check_circle"}
              </span>
            </div>
            <div>
              <h2 className="text-lg font-semibold text-on-surface">
                {pending ? "Transaction en attente de minage" : "Transaction dans un bloc"}
              </h2>
              <p className="text-sm text-on-surface-variant">
                {pending
                  ? "Elle est dans le mempool. Minée un bloc pour la confirmer."
                  : "Le nœud l’a ajoutée à la blockchain."}
              </p>
            </div>
          </div>

          <div className="flex flex-col gap-1">
            <span className="text-xs text-on-surface-variant">Identifiant de transaction</span>
            <div className="p-3 bg-surface-container-low border border-outline-variant rounded font-mono text-xs break-all text-on-surface">
              {sent.id}
            </div>
          </div>

          <p className="text-xs text-on-surface-variant">
            Le suivi se met à jour toutes les 5 secondes. Un message s’affiche dès que la
            transaction entre dans un bloc.
          </p>

          <div className="flex flex-wrap items-center gap-2">
            {isLocalNode(nodeUrl) ? (
              <a
                href={`${nodeUrl}/miner`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-2 px-4 py-2 bg-primary text-on-primary rounded-lg text-sm font-medium hover:bg-on-primary-container"
              >
                <span className="material-symbols-outlined text-lg" aria-hidden="true">
                  terminal
                </span>
                Miner sur ce nœud
              </a>
            ) : null}
            <button
              type="button"
              onClick={() => {
                setSent(null);
                setAmount("");
                setTo("");
                setStep(1);
              }}
              className="px-4 py-2 bg-surface text-on-surface border border-outline-variant rounded-lg text-sm font-medium hover:bg-surface-container"
            >
              Nouveau transfert
            </button>
          </div>
        </section>
      ) : null}
    </main>
  );
}
