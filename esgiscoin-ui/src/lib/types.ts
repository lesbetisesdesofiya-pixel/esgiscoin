export const SATOSHIS_PER_COIN = 100000000;

export interface TxInput {
  transaction: string;
  index: number;
  amount: number;
  address: string;
  signature?: string;
}

export interface TxOutput {
  amount: number;
  address: string;
}

export interface Transaction {
  id: string;
  hash: string | null;
  type: "regular" | "fee" | "reward";
  data: {
    inputs: TxInput[];
    outputs: TxOutput[];
  };
}

export interface Block {
  index: number;
  previousHash: string;
  timestamp: number;
  nonce: number;
  hash: string;
  transactions: Transaction[];
}

export interface Peer {
  url: string;
}

export interface WalletInfo {
  id: string;
  addresses: string[];
}

export interface LocalWallet extends WalletInfo {
  name: string;
  secret: string;
}

export type TxKind = "reward" | "sent" | "received" | "fee";

export interface WalletTx {
  key: string;
  id: string;
  hash: string;
  kind: TxKind;
  /** Montant en satoshis, signé : positif = entrée, négatif = sortie. */
  amount: number;
  counterparty: string;
  time: number;
  blockIndex: number | null;
}

const WORDLIST = [
  "horizon", "atelier", "cahier", "boussole", "cristal", "nuage", "source", "rivage",
  "sommet", "prisme", "signal", "valeur", "ancre", "brise", "clarte", "dunes",
  "eclat", "foret", "glacier", "jardin", "lumiere", "marbre", "ocean", "phare",
  "abeille", "argent", "aurore", "bambou", "bassin", "berger", "bougie", "bureau",
  "cactus", "calme", "canard", "cascade", "cedre", "cerise", "chateau", "colline",
  "corail", "cuivre", "dauphin", "diamant", "drapeau", "ecurie", "etoile", "falaise",
  "feuille", "flamme", "fontaine", "galet", "gazon", "harpe", "ivoire", "lanterne",
  "lichen", "lotus", "maison", "miroir", "montagne", "mousson", "neige", "oranger",
  "palais", "papillon", "parfum", "plume", "prairie", "raisin", "riviere", "rocher",
  "roseau", "safran", "sable", "sentier", "soleil", "tulipe", "velours", "verger",
  "voyage", "zenith",
];

export function generateMnemonic(count = 12): string {
  const picked: string[] = [];
  const pool = [...WORDLIST];
  const bytes = new Uint32Array(1);

  while (picked.length < count && pool.length > 0) {
    crypto.getRandomValues(bytes);
    const idx = bytes[0] % pool.length;
    picked.push(pool[idx]);
    pool.splice(idx, 1);
  }

  return picked.join(" ");
}

export function parseWords(text: string): string[] {
  return text
    .trim()
    .toLowerCase()
    .split(/\s+/)
    .filter((word) => word.length > 0);
}

export function formatEGC(satoshis: number | null | undefined): string {
  if (satoshis === null || satoshis === undefined || Number.isNaN(satoshis)) {
    return "0,00";
  }

  return (satoshis / SATOSHIS_PER_COIN).toLocaleString("fr-FR", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 8,
  });
}

export function formatSignedEGC(satoshis: number): string {
  const value = formatEGC(Math.abs(satoshis));
  return `${satoshis < 0 ? "-" : "+"}${value}`;
}

export function shortHash(value: string | null | undefined, size = 8): string {
  if (!value) return "—";
  if (value === "0") return "genesis";
  if (value.length <= size * 2) return value;
  return `${value.slice(0, size)}…${value.slice(-size)}`;
}

export function formatDate(timestamp: number | null | undefined): string {
  if (!timestamp) return "—";
  return new Date(timestamp * 1000).toLocaleString("fr-FR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function formatDuration(totalSeconds: number): string {
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

/** Affiche un montant en satoshis d'une transaction (arrondi au centième d'EGC). */
export function txAmountLabel(satoshis: number): string {
  return `${formatSignedEGC(satoshis)} EGC`;
}
