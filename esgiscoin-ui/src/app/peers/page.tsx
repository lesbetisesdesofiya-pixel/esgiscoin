"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useApp } from "@/components/AppProvider";
import * as api from "@/lib/api";
import { shortHash } from "@/lib/types";

interface Probe {
  height: number | null;
  latencyMs: number | null;
  latestHash: string | null;
  online: boolean;
}

export default function PeersPage() {
  const { peers, blocks, nodeUrl, addPeerToNode, notify, refresh, connected } = useApp();
  const [probes, setProbes] = useState<Record<string, Probe>>({});
  const [query, setQuery] = useState("");
  const [url, setUrl] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [probing, setProbing] = useState(false);
  const mounted = useRef(true);

  const runProbes = useCallback(async () => {
    if (!peers.length) {
      setProbes({});
      return;
    }
    setProbing(true);
    const entries = await Promise.all(
      peers.map(async (peer) => {
        const result = await api.probePeer(peer.url);
        return [
          peer.url,
          result
            ? {
                height: result.height,
                latencyMs: result.latencyMs,
                latestHash: result.latestHash,
                online: true,
              }
            : { height: null, latencyMs: null, latestHash: null, online: false },
        ] as const;
      }),
    );
    if (mounted.current) {
      setProbes(Object.fromEntries(entries));
      setProbing(false);
    }
  }, [peers]);

  useEffect(() => {
    mounted.current = true;
    void runProbes();
    const timer = setInterval(() => void runProbes(), 15000);
    return () => {
      mounted.current = false;
      clearInterval(timer);
    };
  }, [runProbes]);

  const latest = blocks.length ? blocks[blocks.length - 1] : null;
  const online = Object.values(probes).filter((probe) => probe.online).length;

  const filtered = useMemo(() => {
    const value = query.trim().toLowerCase();
    if (!value) return peers;
    return peers.filter((peer) => peer.url.toLowerCase().includes(value));
  }, [peers, query]);

  const add = async (event: React.FormEvent) => {
    event.preventDefault();
    setError("");
    const target = api.normalizeNodeUrl(url);
    if (!target) {
      setError("Indiquez l’URL du nœud.");
      return;
    }
    if (target === api.normalizeNodeUrl(nodeUrl)) {
      setError("C’est déjà le nœud auquel vous êtes connecté.");
      return;
    }
    setBusy(true);
    try {
      await addPeerToNode(target);
      setUrl("");
      await runProbes();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Ajout impossible.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="flex-1 w-full max-w-7xl mx-auto px-4 md:px-6 py-6 md:py-8 flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-semibold text-on-surface">Pairs P2P</h1>
        <p className="text-sm text-on-surface-variant">
          Les pairs sont lus sur le nœud. La latence et la hauteur sont mesurées depuis ce
          navigateur, à chaque actualisation.
        </p>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="flex flex-col gap-1 p-4 bg-surface border border-outline-variant rounded-xl">
          <span className="text-xs text-on-surface-variant">Ce nœud</span>
          <span className="font-mono text-sm text-on-surface break-all">
            {nodeUrl.replace(/^https?:\/\//, "")}
          </span>
          <span className="text-xs text-on-surface-variant">
            {connected === true ? "en ligne" : connected === false ? "hors ligne" : "test"}
          </span>
        </div>
        <div className="flex flex-col gap-1 p-4 bg-surface border border-outline-variant rounded-xl">
          <span className="text-xs text-on-surface-variant">Hauteur locale</span>
          <span className="font-mono text-xl font-semibold tabular-nums">
            {latest ? `#${latest.index}` : "—"}
          </span>
        </div>
        <div className="flex flex-col gap-1 p-4 bg-surface border border-outline-variant rounded-xl">
          <span className="text-xs text-on-surface-variant">Dernier hash</span>
          <span className="font-mono text-xs break-all">{shortHash(latest?.hash, 6)}</span>
        </div>
        <div className="flex flex-col gap-1 p-4 bg-surface border border-outline-variant rounded-xl">
          <span className="text-xs text-on-surface-variant">Pairs joignables</span>
          <span className="font-mono text-xl font-semibold tabular-nums">
            {peers.length ? `${online}/${peers.length}` : "—"}
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <section className="lg:col-span-7 bg-surface border border-outline-variant rounded-xl shadow-sm overflow-hidden">
          <header className="p-4 border-b border-outline-variant flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold text-on-surface">Pairs du nœud</h2>
              <p className="text-xs text-on-surface-variant">
                {probing ? "Mesure en cours…" : "Mesure toutes les 15 s"}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <div className="flex items-center gap-1 px-2 py-1 bg-surface border border-outline-variant rounded-lg">
                <span className="material-symbols-outlined text-base text-on-surface-variant" aria-hidden="true">
                  search
                </span>
                <input
                  type="search"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="Filtrer"
                  aria-label="Filtrer les pairs"
                  className="w-28 bg-transparent text-xs text-on-surface outline-none"
                />
              </div>
              <button
                type="button"
                onClick={() => void runProbes()}
                disabled={probing}
                className="inline-flex items-center gap-1 px-3 py-1 bg-surface text-on-surface border border-outline-variant rounded-lg text-xs font-medium hover:bg-surface-container disabled:opacity-60"
              >
                <span className="material-symbols-outlined text-base" aria-hidden="true">
                  refresh
                </span>
                Mesurer
              </button>
            </div>
          </header>

          {peers.length === 0 ? (
            <p className="p-6 text-sm text-on-surface-variant">
              Aucun pair enregistré. Lancez un second nœud puis ajoutez son URL à droite.
            </p>
          ) : filtered.length === 0 ? (
            <p className="p-6 text-sm text-on-surface-variant">Aucun pair ne correspond au filtre.</p>
          ) : (
            <ul className="divide-y divide-outline-variant">
              {filtered.map((peer) => {
                const probe = probes[peer.url];
                return (
                  <li key={peer.url} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex flex-col gap-1 min-w-0">
                      <span className="font-mono text-sm text-on-surface break-all">{peer.url}</span>
                      <span className="text-xs text-on-surface-variant">
                        {probe?.latestHash ? `tête ${shortHash(probe.latestHash, 6)}` : "aucune réponse"}
                      </span>
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
                      <div className="flex flex-col items-end">
                        <span className="font-mono text-xs text-on-surface tabular-nums">
                          {probe?.height !== null && probe?.height !== undefined ? `#${probe.height}` : "—"}
                        </span>
                        <span className="text-xs text-on-surface-variant tabular-nums">
                          {probe?.latencyMs !== null && probe?.latencyMs !== undefined
                            ? `${probe.latencyMs} ms`
                            : "—"}
                        </span>
                      </div>
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-medium ${
                          probe?.online
                            ? probe.height !== null && latest && probe.height === latest.index
                              ? "bg-success-container text-on-success-container"
                              : "bg-warning-container text-on-warning-container"
                            : "bg-error-container text-on-error-container"
                        }`}
                      >
                        <span
                          className={`w-2 h-2 rounded-full ${
                            probe?.online
                              ? probe.height !== null && latest && probe.height === latest.index
                                ? "bg-success"
                                : "bg-warning"
                              : "bg-error"
                          }`}
                          aria-hidden="true"
                        />
                        {probe?.online
                          ? probe.height !== null && latest && probe.height === latest.index
                            ? "synchronisé"
                            : "en retard"
                          : "hors ligne"}
                      </span>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <div className="lg:col-span-5 flex flex-col gap-6">
          <section className="bg-surface border border-outline-variant rounded-xl p-6 shadow-sm flex flex-col gap-4">
            <div>
              <h2 className="text-sm font-semibold text-on-surface">Ajouter un pair</h2>
              <p className="text-xs text-on-surface-variant">
                Le nœud contacte l’URL, vérifie sa chaîne, puis l’ajoute.
              </p>
            </div>
            <form onSubmit={add} className="flex flex-col gap-3">
              <label className="flex flex-col gap-1">
                <span className="text-xs font-medium text-on-surface">URL du nœud</span>
                <input
                  type="text"
                  value={url}
                  onChange={(event) => setUrl(event.target.value)}
                  placeholder="http://192.168.1.20:3001"
                  spellCheck={false}
                  className="w-full px-3 py-2 bg-surface text-on-surface border border-outline-variant rounded-lg font-mono text-xs focus:border-primary focus:ring-2 focus:ring-primary-container focus:outline-none"
                />
              </label>
              {error ? (
                <p role="alert" className="text-sm text-error">
                  {error}
                </p>
              ) : null}
              <button
                type="submit"
                disabled={busy}
                className="self-start inline-flex items-center gap-2 px-4 py-2 bg-primary text-on-primary rounded-lg text-sm font-medium hover:bg-on-primary-container disabled:opacity-60"
              >
                <span className="material-symbols-outlined text-lg" aria-hidden="true">
                  add_link
                </span>
                {busy ? "Ajout…" : "Ajouter le pair"}
              </button>
            </form>
            <p className="text-xs text-on-surface-variant">
              Pour retirer un pair, redémarrez le nœud : la liste des pairs n’est pas enregistrée
              sur le disque.
            </p>
          </section>

          <section className="bg-surface border border-outline-variant rounded-xl p-6 shadow-sm flex flex-col gap-3">
            <h2 className="text-sm font-semibold text-on-surface">Lancer un second nœud</h2>
            <code className="p-3 bg-surface-container-low border border-outline-variant rounded font-mono text-xs break-all">
              PORT=3002 node bin/naivecoin.js --name 2
            </code>
            <p className="text-xs text-on-surface-variant">
              Sur une autre machine, écoutez sur 0.0.0.0 et utilisez l’adresse IP de la machine.
              Le navigateur doit pouvoir joindre le port 3001.
            </p>
            <button
              type="button"
              onClick={() => {
                void refresh();
                void runProbes();
                notify("info", "Mesures et données du nœud actualisées.");
              }}
              className="self-start inline-flex items-center gap-1 px-3 py-1.5 bg-surface text-on-surface border border-outline-variant rounded-lg text-xs font-medium hover:bg-surface-container"
            >
              <span className="material-symbols-outlined text-base" aria-hidden="true">
                sync
              </span>
              Actualiser
            </button>
          </section>
        </div>
      </div>
    </main>
  );
}
