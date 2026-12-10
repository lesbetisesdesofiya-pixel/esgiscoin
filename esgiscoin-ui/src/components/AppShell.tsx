"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useApp } from "./AppProvider";
import { isLocalNode } from "@/lib/api";

const NAV = [
  { href: "/", label: "Portefeuille", icon: "account_balance_wallet" },
  { href: "/transfer", label: "Transférer", icon: "send" },
  { href: "/explorer", label: "Explorateur", icon: "explore" },
  { href: "/peers", label: "Pairs", icon: "hub" },
];

function Logo() {
  return (
    <svg width="32" height="32" viewBox="0 0 32 32" fill="none" aria-hidden="true" className="shrink-0">
      <rect width="32" height="32" rx="8" fill="#1E40AF" />
      <path
        d="M9.5 11.5L16 8L22.5 11.5V20.5L16 24L9.5 20.5V11.5Z"
        stroke="#FFFFFF"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <path d="M13 16H19M13 13H17.5M13 19H17.5" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const {
    nodeUrl,
    connected,
    checkingNode,
    blocks,
    peers,
    wallet,
    toast,
    connectNode,
  } = useApp();

  const [nodeOpen, setNodeOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [draftNode, setDraftNode] = useState(nodeUrl);
  const popoverRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setDraftNode(nodeUrl);
  }, [nodeUrl]);

  useEffect(() => {
    setMenuOpen(false);
    setNodeOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!nodeOpen) return;
    const onClick = (event: MouseEvent) => {
      if (!popoverRef.current?.contains(event.target as Node)) setNodeOpen(false);
    };
    document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, [nodeOpen]);

  const counts: Record<string, number | null> = {
    "/explorer": blocks.length ? blocks.length : null,
    "/peers": peers.length ? peers.length : null,
  };

  const statusLabel =
    connected === true ? "Connecté" : connected === false ? "Hors ligne" : "Test…";
  const statusClass =
    connected === true
      ? "bg-success-container text-on-success-container"
      : connected === false
        ? "bg-error-container text-on-error-container"
        : "bg-surface-container text-on-surface-variant";
  const dotClass =
    connected === true
      ? "bg-success"
      : connected === false
        ? "bg-error"
        : "bg-warning";

  return (
    <div className="min-h-screen flex flex-col">
      <header className="sticky top-0 z-30 bg-surface border-b border-outline-variant">
        <div className="max-w-7xl mx-auto px-4 md:px-6 h-16 flex items-center justify-between gap-4">
          <Link
            href="/"
            className="flex items-center gap-2 shrink-0 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            <Logo />
            <span className="text-lg font-semibold text-on-surface">EsgisCoin</span>
          </Link>

          <nav aria-label="Navigation principale" className="hidden md:flex items-center gap-1">
            {NAV.map((item) => {
              const active =
                item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={`inline-flex items-center gap-1 px-4 py-2 rounded text-sm font-medium transition-colors ${
                    active
                      ? "bg-primary-container text-on-primary-container"
                      : "text-on-surface-variant hover:bg-surface-container hover:text-on-surface"
                  }`}
                >
                  <span className="material-symbols-outlined text-lg" aria-hidden="true">
                    {item.icon}
                  </span>
                  <span>{item.label}</span>
                  {counts[item.href] ? (
                    <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-surface-container text-on-surface-variant text-xs tabular-nums">
                      {counts[item.href]}
                    </span>
                  ) : null}
                </Link>
              );
            })}
          </nav>

          {connected === true && isLocalNode(nodeUrl) ? (
            <a
              href={`${nodeUrl}/miner`}
              target="_blank"
              rel="noreferrer"
              className="hidden sm:inline-flex items-center gap-1 px-3 py-2 rounded-lg bg-surface text-on-surface border border-outline-variant text-sm font-medium hover:bg-surface-container"
            >
              <span className="material-symbols-outlined text-lg" aria-hidden="true">
                terminal
              </span>
              Miner
            </a>
          ) : null}

          <div className="flex items-center gap-2 relative" ref={popoverRef}>
            <button
              type="button"
              onClick={() => setNodeOpen((open) => !open)}
              aria-expanded={nodeOpen}
              aria-controls="node-popover"
              className="inline-flex items-center gap-2 px-2 py-1 rounded-full border border-outline-variant bg-surface hover:bg-surface-container-low focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              <span
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium ${statusClass}`}
              >
                <span className={`w-2 h-2 rounded-full ${dotClass}`} aria-hidden="true" />
                <span className="hidden sm:inline">{statusLabel}</span>
              </span>
              <span className="font-mono text-xs text-on-surface hidden lg:inline">
                {nodeUrl.replace(/^https?:\/\//, "")}
              </span>
              <span className="material-symbols-outlined text-base text-on-surface-variant" aria-hidden="true">
                expand_more
              </span>
            </button>

            {nodeOpen ? (
              <div
                id="node-popover"
                role="dialog"
                aria-label="Configuration du nœud"
                className="absolute right-0 top-12 w-80 bg-surface border border-outline-variant rounded-xl shadow-lg p-4 z-40 flex flex-col gap-3"
              >
                <div className="flex items-center justify-between">
                  <span className="text-sm font-semibold text-on-surface">Nœud EsgisCoin</span>
                  <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-medium ${statusClass}`}>
                    {statusLabel}
                  </span>
                </div>
                <form
                  className="flex flex-col gap-3"
                  onSubmit={async (event) => {
                    event.preventDefault();
                    const ok = await connectNode(draftNode);
                    if (ok) setNodeOpen(false);
                  }}
                >
                  <label className="flex flex-col gap-1">
                    <span className="text-xs font-medium text-on-surface">URL du nœud RPC</span>
                    <input
                      type="text"
                      value={draftNode}
                      onChange={(event) => setDraftNode(event.target.value)}
                      placeholder="http://localhost:3001"
                      className="w-full px-2 py-2 bg-surface text-on-surface border border-outline-variant rounded-lg font-mono text-xs focus:border-primary focus:ring-2 focus:ring-primary-container focus:outline-none"
                    />
                  </label>
                  <p className="text-xs text-on-surface-variant">
                    {wallet
                      ? "Votre portefeuille est local. Pour signer sur un autre nœud, reconnectez-le avec votre phrase secrète."
                      : "Le nœud lit et écrit la blockchain réelle."}
                  </p>
                  <div className="flex items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setDraftNode(nodeUrl);
                        setNodeOpen(false);
                      }}
                      className="px-2 py-1 rounded text-on-surface-variant text-xs"
                    >
                      Annuler
                    </button>
                    <button
                      type="submit"
                      disabled={checkingNode}
                      className="px-4 py-1.5 bg-primary text-on-primary rounded-lg text-xs font-medium hover:bg-on-primary-container disabled:opacity-60"
                    >
                      {checkingNode ? "Test…" : "Appliquer"}
                    </button>
                  </div>
                </form>
              </div>
            ) : null}

            <button
              type="button"
              onClick={() => setMenuOpen((open) => !open)}
              aria-label="Ouvrir le menu"
              aria-expanded={menuOpen}
              className="md:hidden inline-flex items-center justify-center w-9 h-9 rounded-lg border border-outline-variant bg-surface text-on-surface"
            >
              <span className="material-symbols-outlined text-xl" aria-hidden="true">
                {menuOpen ? "close" : "menu"}
              </span>
            </button>
          </div>
        </div>

        {menuOpen ? (
          <nav aria-label="Navigation mobile" className="md:hidden border-t border-outline-variant bg-surface px-4 py-2 flex flex-col gap-1">
            {connected === true && isLocalNode(nodeUrl) ? (
              <a
                href={`${nodeUrl}/miner`}
                target="_blank"
                rel="noreferrer"
                className="flex items-center gap-2 px-2 py-2 rounded text-sm font-medium text-on-surface-variant"
              >
                <span className="material-symbols-outlined text-lg" aria-hidden="true">
                  terminal
                </span>
                Miner sur ce nœud
              </a>
            ) : null}
            {NAV.map((item) => {
              const active =
                item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`flex items-center justify-between px-2 py-2 rounded text-sm font-medium ${
                    active
                      ? "bg-primary-container text-on-primary-container"
                      : "text-on-surface-variant"
                  }`}
                >
                  <span>{item.label}</span>
                  {counts[item.href] ? (
                    <span className="px-2 py-0.5 rounded-full bg-surface-container text-xs">
                      {counts[item.href]}
                    </span>
                  ) : null}
                </Link>
              );
            })}
          </nav>
        ) : null}
      </header>

      {connected === false ? (
        <div className="bg-error-container text-on-error-container border-b border-outline-variant">
          <div className="max-w-7xl mx-auto px-4 md:px-6 py-3 flex items-center gap-3 text-sm">
            <span className="material-symbols-outlined" aria-hidden="true">
              warning
            </span>
            <p className="min-w-0">
              Le nœud <span className="font-mono">{nodeUrl}</span> ne répond pas. Lancez-le avec{" "}
              <code className="font-mono bg-surface/60 px-1 rounded">
                node bin/naivecoin.js -p 3001 --name 1
              </code>
            </p>
          </div>
        </div>
      ) : null}

      <div className="flex-1 flex flex-col">{children}</div>

      <footer className="bg-surface border-t border-outline-variant">
        <div className="max-w-7xl mx-auto px-4 md:px-6 py-4 flex flex-col sm:flex-row items-center justify-between gap-2 text-on-surface-variant">
          <span className="text-xs">
            EsgisCoin v1.2.0 • Blockchain Proof-of-Work (SHA-256) &amp; signatures EdDSA
          </span>
          <div className="flex items-center gap-4 text-xs font-medium">
            <Link href="/explorer" className="hover:text-on-surface">
              Explorateur
            </Link>
            <Link href="/peers" className="hover:text-on-surface">
              État du réseau
            </Link>
          </div>
        </div>
      </footer>

      <div
        role="status"
        aria-live="polite"
        className={`fixed bottom-6 right-6 z-50 max-w-sm flex items-center gap-2 px-4 py-3 rounded-lg shadow-lg bg-inverse-surface text-inverse-on-surface text-sm transition-opacity ${
          toast ? "opacity-100" : "opacity-0 pointer-events-none"
        }`}
      >
        <span className="material-symbols-outlined text-base" aria-hidden="true">
          {toast?.kind === "error"
            ? "error"
            : toast?.kind === "info"
              ? "info"
              : "check_circle"}
        </span>
        <span>{toast?.message ?? ""}</span>
      </div>
    </div>
  );
}
