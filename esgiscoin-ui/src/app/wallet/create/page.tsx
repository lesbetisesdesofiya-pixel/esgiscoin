"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useApp } from "@/components/AppProvider";
import { isLocalNode } from "@/lib/api";
import { formatEGC, generateMnemonic, parseWords, shortHash } from "@/lib/types";

type Mode = "create" | "restore" | "list";

export default function CreateWalletPage() {
  const { wallet, wallets, address, balance, createWallet, restoreWallet, selectWallet, nodeUrl, notify } =
    useApp();
  const [mode, setMode] = useState<Mode>("create");
  const [name, setName] = useState("Portefeuille principal");
  const [mnemonic, setMnemonic] = useState("");
  const [restoreText, setRestoreText] = useState("");
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [created, setCreated] = useState<{ address: string } | null>(null);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("mode") === "restore") setMode("restore");
    setMnemonic(generateMnemonic(12));
  }, []);

  const words = useMemo(() => parseWords(mnemonic), [mnemonic]);
  const restoreWords = useMemo(() => parseWords(restoreText), [restoreText]);

  const copy = async (value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      notify("success", "Copié dans le presse-papiers.");
    } catch {
      notify("error", "Copie impossible : autorisez le presse-papiers.");
    }
  };

  const submitCreate = async (event: React.FormEvent) => {
    event.preventDefault();
    setError("");
    if (words.length < 12) {
      setError("La phrase doit contenir 12 mots.");
      return;
    }
    if (!saved) {
      setError("Confirmez d’abord que vous avez sauvegardé la phrase.");
      return;
    }

    setBusy(true);
    try {
      const local = await createWallet(name, words.join(" "));
      setCreated({ address: local.addresses[0] ?? "" });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Création impossible.");
    } finally {
      setBusy(false);
    }
  };

  const submitRestore = async (event: React.FormEvent) => {
    event.preventDefault();
    setError("");
    if (restoreWords.length < 12) {
      setError("Entrez vos 12 mots exactement.");
      return;
    }

    setBusy(true);
    try {
      const local = await restoreWallet(restoreWords.join(" "));
      setCreated({ address: local.addresses[0] ?? "" });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Restauration impossible.");
    } finally {
      setBusy(false);
    }
  };

  if (created) {
    return (
      <main className="flex-1 w-full max-w-3xl mx-auto px-4 md:px-6 py-10 flex flex-col gap-6">
        <section className="bg-surface border border-outline-variant rounded-xl p-6 md:p-8 shadow-sm flex flex-col gap-4">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-success-container text-success flex items-center justify-center">
              <span className="material-symbols-outlined text-2xl" aria-hidden="true">
                check_circle
              </span>
            </div>
            <div>
              <h1 className="text-xl font-semibold text-on-surface">Portefeuille actif</h1>
              <p className="text-sm text-on-surface-variant">
                Il est lié au nœud <span className="font-mono">{nodeUrl.replace(/^https?:\/\//, "")}</span>.
              </p>
            </div>
          </div>

          <div className="flex flex-col gap-1">
            <span className="text-xs text-on-surface-variant">Solde de l’adresse</span>
            <span className="text-3xl font-bold text-on-surface tabular-nums">
              {formatEGC(balance)} <span className="text-lg font-semibold text-on-surface-variant">EGC</span>
            </span>
          </div>

          {(balance ?? 0) === 0 ? (
            <p className="text-xs text-on-surface-variant">
              Votre portefeuille est vide. Recevez des EGC par un transfert, ou demandez-les au
              nœud depuis votre portefeuille.
            </p>
          ) : null}

          <div className="flex flex-col gap-1">
            <span className="text-xs text-on-surface-variant">Adresse publique</span>
            <div className="p-3 bg-surface-container-low border border-outline-variant rounded font-mono text-xs break-all text-on-surface">
              {created.address || address}
            </div>
          </div>

          <div className="p-4 bg-warning-container text-on-warning-container border border-outline-variant rounded-lg text-sm">
            Gardez vos 12 mots hors ligne. C’est la seule façon de retrouver ce portefeuille sur un
            autre appareil.
          </div>

          <div className="flex flex-wrap gap-2">
            <Link
              href="/"
              className="inline-flex items-center gap-2 px-4 py-2 bg-primary text-on-primary rounded-lg text-sm font-medium hover:bg-on-primary-container"
            >
              <span className="material-symbols-outlined text-lg" aria-hidden="true">
                account_balance_wallet
              </span>
              Voir mon portefeuille
            </Link>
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
        </section>
      </main>
    );
  }

  return (
    <main className="flex-1 w-full max-w-3xl mx-auto px-4 md:px-6 py-6 md:py-8 flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-semibold text-on-surface">Créer un portefeuille</h1>
        <p className="text-sm text-on-surface-variant">
          Une phrase de 12 mots protège vos EGC. Le nœud dérive la clé et garde le portefeuille
          pour signer vos transactions.
        </p>
      </div>

      <div role="tablist" aria-label="Mode" className="inline-flex p-1 bg-surface-container rounded-lg w-full sm:w-auto">
        {(
          [
            { id: "create", label: "Nouveau portefeuille", icon: "add" },
            { id: "restore", label: "Se connecter", icon: "key" },
            { id: "list", label: "Mes portefeuilles", icon: "list" },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={mode === tab.id}
            onClick={() => {
              setMode(tab.id);
              setError("");
            }}
            className={`flex-1 sm:flex-none inline-flex items-center justify-center gap-1 px-4 py-2 rounded text-sm font-medium ${
              mode === tab.id
                ? "bg-surface text-on-surface shadow-sm"
                : "text-on-surface-variant hover:text-on-surface"
            }`}
          >
            <span className="material-symbols-outlined text-base" aria-hidden="true">
              {tab.icon}
            </span>
            {tab.label}
          </button>
        ))}
      </div>

      {mode === "create" ? (
        <form
          onSubmit={submitCreate}
          className="bg-surface border border-outline-variant rounded-xl p-6 shadow-sm flex flex-col gap-5"
        >
          <label className="flex flex-col gap-1">
            <span className="text-sm font-medium text-on-surface">Nom du portefeuille</span>
            <input
              type="text"
              value={name}
              onChange={(event) => setName(event.target.value)}
              maxLength={40}
              className="w-full px-3 py-2 bg-surface text-on-surface border border-outline-variant rounded-lg text-sm focus:border-primary focus:ring-2 focus:ring-primary-container focus:outline-none"
            />
          </label>

          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-medium text-on-surface">Phrase secrète (12 mots)</span>
              <button
                type="button"
                onClick={() => {
                  setMnemonic(generateMnemonic(12));
                  setSaved(false);
                }}
                className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
              >
                <span className="material-symbols-outlined text-base" aria-hidden="true">
                  refresh
                </span>
                Régénérer
              </button>
            </div>
            <ol className="grid grid-cols-2 sm:grid-cols-3 gap-2 p-3 bg-surface-container-low border border-outline-variant rounded-lg">
              {words.map((word, index) => (
                <li key={`${word}-${index}`} className="flex items-center gap-2 font-mono text-xs text-on-surface">
                  <span className="text-on-surface-variant tabular-nums w-4 text-right">{index + 1}</span>
                  {word}
                </li>
              ))}
            </ol>
            <button
              type="button"
              onClick={() => copy(words.join(" "))}
              className="self-start inline-flex items-center gap-1 text-xs font-medium text-on-surface-variant hover:text-on-surface"
            >
              <span className="material-symbols-outlined text-base" aria-hidden="true">
                content_copy
              </span>
              Copier les 12 mots
            </button>
          </div>

          <label className="flex items-start gap-2 p-3 bg-warning-container text-on-warning-container border border-outline-variant rounded-lg text-sm">
            <input
              type="checkbox"
              checked={saved}
              onChange={(event) => setSaved(event.target.checked)}
              className="mt-0.5 accent-[#1e40af]"
            />
            <span>J’ai écrit ces 12 mots dans un endroit sûr. Sans eux, le portefeuille est perdu.</span>
          </label>

          {error ? (
            <p role="alert" className="text-sm text-error">
              {error}
            </p>
          ) : null}

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="submit"
              disabled={busy || !saved}
              className="inline-flex items-center gap-2 px-4 py-2 bg-primary text-on-primary rounded-lg text-sm font-medium hover:bg-on-primary-container disabled:opacity-60"
            >
              <span className="material-symbols-outlined text-lg" aria-hidden="true">
                {busy ? "progress_activity" : "add"}
              </span>
              {busy ? "Création…" : "Créer le portefeuille"}
            </button>
            <Link href="/" className="text-sm text-on-surface-variant hover:text-on-surface">
              Annuler
            </Link>
          </div>
        </form>
      ) : mode === "restore" ? (
        <form
          onSubmit={submitRestore}
          className="bg-surface border border-outline-variant rounded-xl p-6 shadow-sm flex flex-col gap-5"
        >
          <div className="p-3 bg-info-container text-on-info-container border border-outline-variant rounded-lg text-sm">
            Entrez les 12 mots du portefeuille. Le nœud retrouve le portefeuille s’il l’a déjà, ou
            en recrée un avec la même clé.
          </div>

          <label className="flex flex-col gap-1">
            <span className="text-sm font-medium text-on-surface">Vos 12 mots</span>
            <textarea
              value={restoreText}
              onChange={(event) => setRestoreText(event.target.value)}
              rows={3}
              placeholder="horizon atelier cahier…"
              className="w-full px-3 py-2 bg-surface text-on-surface border border-outline-variant rounded-lg font-mono text-sm focus:border-primary focus:ring-2 focus:ring-primary-container focus:outline-none"
            />
            <span className="text-xs text-on-surface-variant">
              {restoreWords.length} mot{restoreWords.length > 1 ? "s" : ""} détecté
              {restoreWords.length > 1 ? "s" : ""} • 12 attendus
            </span>
          </label>

          {wallet ? (
            <p className="text-xs text-on-surface-variant">
              Portefeuille actif : {wallet.name} • {shortHash(wallet.addresses[0] ?? "", 6)}
            </p>
          ) : null}

          {error ? (
            <p role="alert" className="text-sm text-error">
              {error}
            </p>
          ) : null}

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="submit"
              disabled={busy}
              className="inline-flex items-center gap-2 px-4 py-2 bg-primary text-on-primary rounded-lg text-sm font-medium hover:bg-on-primary-container disabled:opacity-60"
            >
              <span className="material-symbols-outlined text-lg" aria-hidden="true">
                {busy ? "progress_activity" : "login"}
              </span>
              {busy ? "Connexion…" : "Se connecter"}
            </button>
            <Link href="/" className="text-sm text-on-surface-variant hover:text-on-surface">
              Annuler
            </Link>
          </div>
        </form>
      ) : (
        <section className="bg-surface border border-outline-variant rounded-xl p-6 shadow-sm flex flex-col gap-4">
          <h2 className="text-lg font-semibold text-on-surface">Mes portefeuilles</h2>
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
        </section>
      )}

      <p className="text-xs text-on-surface-variant">
        Le nœud actuel est <span className="font-mono">{nodeUrl}</span>. Pour utiliser un autre
        nœud, changez-le dans l’en-tête, puis créez ou restaurez le portefeuille sur ce nœud.
      </p>
    </main>
  );
}
