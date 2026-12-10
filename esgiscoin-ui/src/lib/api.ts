import type { Block, Peer, Transaction, WalletInfo } from "./types";

export class ApiError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

/** True when the node URL points to the same machine (loopback). Only a local node can mine. */
export function isLocalNode(raw: string): boolean {
  try {
    const url = new URL(normalizeNodeUrl(raw));
    const host = url.hostname.toLowerCase();
    return (
      host === "localhost" ||
      host === "127.0.0.1" ||
      host === "::1" ||
      host === "0.0.0.0"
    );
  } catch {
    return false;
  }
}

export function normalizeNodeUrl(raw: string): string {
  let url = raw.trim().replace(/\/+$/, "");
  if (!url) return "";
  if (!/^https?:\/\//i.test(url)) url = `http://${url}`;
  return url;
}

async function request<T>(
  base: string,
  path: string,
  options: RequestInit = {},
): Promise<T> {
  let response: Response;

  try {
    response = await fetch(`${normalizeNodeUrl(base)}${path}`, {
      ...options,
      cache: "no-store",
    });
  } catch {
    throw new ApiError(`Le nœud ${base} ne répond pas.`, 0);
  }

  if (!response.ok) {
    const text = await response.text();
    throw new ApiError(text || `Erreur HTTP ${response.status}`, response.status);
  }

  if (response.status === 204) return undefined as T;
  return (await response.json()) as T;
}

export function getBlocks(base: string): Promise<Block[]> {
  return request<Block[]>(base, "/blockchain/blocks");
}

export function getLatestBlock(base: string): Promise<Block> {
  return request<Block>(base, "/blockchain/blocks/latest");
}

export function getBlock(base: string, index: number): Promise<Block> {
  return request<Block>(base, `/blockchain/blocks/${index}`);
}

export function getBlockById(base: string, id: string | number): Promise<Block> {
  return request<Block>(base, `/blockchain/blocks/${encodeURIComponent(String(id))}`);
}

export function getMempool(base: string): Promise<Transaction[]> {
  return request<Transaction[]>(base, "/blockchain/transactions");
}

export function getPeers(base: string): Promise<Peer[]> {
  return request<Peer[]>(base, "/node/peers");
}

export function addPeer(base: string, url: string): Promise<Peer> {
  return request<Peer>(base, "/node/peers", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ url: normalizeNodeUrl(url) }),
  });
}

export async function getBalance(base: string, address: string): Promise<number> {
  try {
    const data = await request<{ balance: number }>(
      base,
      `/operator/${encodeURIComponent(address)}/balance`,
    );
    return data.balance ?? 0;
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) return 0;
    throw error;
  }
}

export function createWallet(base: string, secret: string): Promise<WalletInfo> {
  return request<WalletInfo>(base, "/operator/wallets", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ password: secret }),
  });
}

export function createAddress(
  base: string,
  walletId: string,
  secret: string,
): Promise<{ address: string }> {
  return request<{ address: string }>(
    base,
    `/operator/wallets/${encodeURIComponent(walletId)}/addresses`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json", password: secret },
    },
  );
}

export function getAddresses(base: string, walletId: string): Promise<string[]> {
  return request<string[]>(
    base,
    `/operator/wallets/${encodeURIComponent(walletId)}/addresses`,
  );
}

export function sendTransaction(
  base: string,
  walletId: string,
  secret: string,
  payload: {
    fromAddress: string;
    toAddress: string;
    amount: number;
    changeAddress: string;
  },
): Promise<Transaction> {
  return request<Transaction>(
    base,
    `/operator/wallets/${encodeURIComponent(walletId)}/transactions`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json", password: secret },
      body: JSON.stringify(payload),
    },
  );
}

/** Demande au nœud de payer depuis les EGC qu'il a minés. */
export function requestFaucet(
  base: string,
  address: string,
  amount?: number,
): Promise<Transaction> {
  return request<Transaction>(base, "/faucet", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(amount ? { address, amount } : { address }),
  });
}

export function getConfirmations(
  base: string,
  transactionId: string,
): Promise<{ confirmations: number }> {
  return request<{ confirmations: number }>(
    base,
    `/node/transactions/${transactionId}/confirmations`,
  );
}

/** Mesure réelle la latence et la hauteur d'un pair, depuis le navigateur. */
export async function probePeer(
  url: string,
): Promise<{ height: number; latestHash: string; latencyMs: number } | null> {
  const started = performance.now();
  try {
    const block = await getLatestBlock(normalizeNodeUrl(url));
    return {
      height: block.index,
      latestHash: block.hash,
      latencyMs: Math.round(performance.now() - started),
    };
  } catch {
    return null;
  }
}
