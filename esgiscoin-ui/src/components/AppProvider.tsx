"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import * as api from "@/lib/api";
import {
  parseWords,
  type Block,
  type LocalWallet,
  type Peer,
  type Transaction,
  type WalletTx,
} from "@/lib/types";

const NODE_KEY = "esgiscoin.node";
const WALLET_KEY = "esgiscoin.wallet";
const WALLETS_KEY = "esgiscoin.wallets";

export interface AppToast {
  id: number;
  kind: "success" | "error" | "info";
  message: string;
}

interface TransferInput {
  from: string;
  to: string;
  /** Montant en satoshis. */
  amount: number;
}

interface AppContextValue {
  nodeUrl: string;
  connected: boolean | null;
  checkingNode: boolean;
  blocks: Block[];
  mempool: Transaction[];
  peers: Peer[];
  wallet: LocalWallet | null;
  wallets: LocalWallet[];
  address: string;
  balances: Record<string, number>;
  balance: number | null;
  txs: WalletTx[];
  totals: { received: number; sent: number; count: number; pending: number };
  loading: boolean;
  lastSync: number | null;
  toast: AppToast | null;
  connectNode: (url: string) => Promise<boolean>;
  createWallet: (name: string, secret: string) => Promise<LocalWallet>;
  restoreWallet: (secret: string) => Promise<LocalWallet>;
  lockWallet: () => void;
  selectAddress: (address: string) => void;
  selectWallet: (wallet: LocalWallet | null) => void;
  refresh: () => Promise<void>;
  addPeerToNode: (url: string) => Promise<void>;
  transfer: (input: TransferInput) => Promise<Transaction>;
  requestFaucet: (amount?: number) => Promise<Transaction>;
  notify: (kind: AppToast["kind"], message: string) => void;
}

const AppContext = createContext<AppContextValue | null>(null);

function collectWalletTxs(
  blocks: Block[],
  mempool: Transaction[],
  addresses: string[],
): WalletTx[] {
  if (!addresses.length) return [];
  const mine = new Set(addresses);
  const result: WalletTx[] = [];

  const read = (
    tx: Transaction,
    time: number,
    blockIndex: number | null,
  ) => {
    const inputs = tx.data?.inputs ?? [];
    const outputs = tx.data?.outputs ?? [];
    const mineInputs = inputs.filter((input) => mine.has(input.address));
    const mineOutputs = outputs.filter((output) => mine.has(output.address));
    const hash = tx.hash || tx.id;
    const key = `${hash}-${blockIndex ?? "pending"}`;

    if (tx.type === "reward" || tx.type === "fee") {
      if (!mineOutputs.length) return;
      result.push({
        key,
        id: tx.id,
        hash,
        kind: tx.type,
        amount: mineOutputs.reduce((sum, output) => sum + output.amount, 0),
        counterparty: "",
        time,
        blockIndex,
      });
      return;
    }

    if (mineInputs.length) {
      const debit =
        mineInputs.reduce((sum, input) => sum + input.amount, 0) -
        mineOutputs.reduce((sum, output) => sum + output.amount, 0);
      const external = outputs.find((output) => !mine.has(output.address));
      result.push({
        key,
        id: tx.id,
        hash,
        kind: "sent",
        amount: -Math.abs(debit),
        counterparty: external?.address ?? "",
        time,
        blockIndex,
      });
      return;
    }

    if (mineOutputs.length) {
      result.push({
        key,
        id: tx.id,
        hash,
        kind: "received",
        amount: mineOutputs.reduce((sum, output) => sum + output.amount, 0),
        counterparty: inputs[0]?.address ?? "",
        time,
        blockIndex,
      });
    }
  };

  for (const block of blocks) {
    for (const tx of block.transactions ?? []) {
      read(tx, block.timestamp, block.index);
    }
  }
  for (const tx of mempool) {
    read(tx, Date.now() / 1000, null);
  }

  return result.sort((a, b) => b.time - a.time);
}

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [nodeUrl, setNodeUrl] = useState("http://localhost:3001");
  const [connected, setConnected] = useState<boolean | null>(null);
  const [checkingNode, setCheckingNode] = useState(false);
  const [blocks, setBlocks] = useState<Block[]>([]);
  const [mempool, setMempool] = useState<Transaction[]>([]);
  const [peers, setPeers] = useState<Peer[]>([]);
  const [wallet, setWallet] = useState<LocalWallet | null>(null);
  const [wallets, setWallets] = useState<LocalWallet[]>([]);
  const [address, setAddress] = useState("");
  const [balances, setBalances] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(false);
  const [lastSync, setLastSync] = useState<number | null>(null);
  const [toast, setToast] = useState<AppToast | null>(null);

  const nodeRef = useRef(nodeUrl);
  const walletRef = useRef<LocalWallet | null>(wallet);
  const inFlight = useRef(false);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pendingRef = useRef<Set<string>>(new Set());

  nodeRef.current = nodeUrl;
  walletRef.current = wallet;

  const notify = useCallback((kind: AppToast["kind"], message: string) => {
    setToast({ id: Date.now(), kind, message });
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 4500);
  }, []);

  useEffect(() => {
    const savedNode = localStorage.getItem(NODE_KEY);
    if (savedNode) setNodeUrl(savedNode);

    const savedWallet = localStorage.getItem(WALLET_KEY);
    if (savedWallet) {
      try {
        const parsed = JSON.parse(savedWallet) as LocalWallet;
        if (parsed?.id && parsed?.secret) {
          setWallet(parsed);
          setAddress(parsed.addresses?.[0] ?? "");
        }
      } catch {
        localStorage.removeItem(WALLET_KEY);
      }
    }

    const savedWallets = localStorage.getItem(WALLETS_KEY);
    if (savedWallets) {
      try {
        const parsed = JSON.parse(savedWallets) as LocalWallet[];
        if (Array.isArray(parsed)) setWallets(parsed);
      } catch {
        localStorage.removeItem(WALLETS_KEY);
      }
    } else if (savedWallet) {
      try {
        const parsed = JSON.parse(savedWallet) as LocalWallet;
        if (parsed?.id && parsed?.secret) setWallets([parsed]);
      } catch {
        // ignore
      }
    }
  }, []);

  const persistWallet = useCallback((next: LocalWallet | null) => {
    setWallet(next);
    if (next) localStorage.setItem(WALLET_KEY, JSON.stringify(next));
    else localStorage.removeItem(WALLET_KEY);
  }, []);

  const persistWallets = useCallback((next: LocalWallet[]) => {
    setWallets(next);
    localStorage.setItem(WALLETS_KEY, JSON.stringify(next));
  }, []);

  const selectWallet = useCallback(
    (next: LocalWallet | null) => {
      persistWallet(next);
      setAddress(next?.addresses?.[0] ?? "");
      if (next) {
        setWallets((prev) => {
          const exists = prev.some((item) => item.id === next.id);
          const updated = exists ? prev : [...prev, next];
          localStorage.setItem(WALLETS_KEY, JSON.stringify(updated));
          return updated;
        });
      }
    },
    [persistWallet],
  );

  const refresh = useCallback(async () => {
    const current = nodeRef.current;
    if (!current || inFlight.current) return;
    inFlight.current = true;
    if (!lastSync) setLoading(true);

    try {
      const [nextBlocks, nextMempool, nextPeers] = await Promise.all([
        api.getBlocks(current),
        api.getMempool(current),
        api.getPeers(current),
      ]);

      setBlocks(nextBlocks);
      setMempool(nextMempool);
      setPeers(nextPeers);
      setConnected(true);
      setLastSync(Date.now());

      const addresses = walletRef.current?.addresses ?? [];
      if (addresses.length) {
        const entries = await Promise.all(
          addresses.map(async (item) => {
            try {
              return [item, await api.getBalance(current, item)] as const;
            } catch {
              return [item, 0] as const;
            }
          }),
        );
        setBalances(Object.fromEntries(entries));
      }
    } catch (error) {
      if (error instanceof api.ApiError && error.status === 0) {
        setConnected(false);
      }
    } finally {
      inFlight.current = false;
      setLoading(false);
    }
  }, [lastSync]);

  useEffect(() => {
    void refresh();
    const timer = setInterval(() => void refresh(), 5000);
    return () => clearInterval(timer);
  }, [refresh]);

  const connectNode = useCallback(
    async (url: string) => {
      const target = api.normalizeNodeUrl(url);
      if (!target) {
        notify("error", "Indiquez l'adresse du nœud.");
        return false;
      }

      setCheckingNode(true);
      try {
        await api.getLatestBlock(target);
      } catch {
        setCheckingNode(false);
        notify("error", `Nœud injoignable : ${target}`);
        return false;
      }

      setCheckingNode(false);
      setNodeUrl(target);
      setConnected(true);
      localStorage.setItem(NODE_KEY, target);
      notify("success", `Connecté au nœud ${target}`);
      await refresh();
      return true;
    },
    [notify, refresh],
  );

  const startWallet = useCallback(
    async (name: string, secret: string) => {
      if (parseWords(secret).length < 5) {
        throw new Error("La phrase secrète doit contenir au moins 5 mots.");
      }

      const created = await api.createWallet(nodeRef.current, secret);
      let addresses = created.addresses ?? [];
      if (!addresses.length) {
        const generated = await api.createAddress(
          nodeRef.current,
          created.id,
          secret,
        );
        addresses = [generated.address];
      }

      const local: LocalWallet = {
        id: created.id,
        addresses,
        name: name.trim() || "Portefeuille principal",
        secret,
      };

      persistWallet(local);
      setAddress(addresses[0]);

      setWallets((prev) => {
        const exists = prev.some((item) => item.id === local.id);
        const updated = exists ? prev : [...prev, local];
        localStorage.setItem(WALLETS_KEY, JSON.stringify(updated));
        return updated;
      });

      notify(
        "success",
        `Portefeuille « ${local.name} » prêt sur ce nœud.`,
      );
      await refresh();
      return local;
    },
    [notify, persistWallet, refresh],
  );

  const createWallet = useCallback(
    (name: string, secret: string) => startWallet(name, secret),
    [startWallet],
  );

  const restoreWallet = useCallback(
    (secret: string) =>
      startWallet("Portefeuille restauré", secret),
    [startWallet],
  );

  const lockWallet = useCallback(() => {
    persistWallet(null);
    setAddress("");
    setBalances({});
    notify("info", "Portefeuille déconnecté de ce navigateur.");
  }, [notify, persistWallet]);

  const selectAddress = useCallback((next: string) => {
    setAddress(next);
  }, []);

  const addPeerToNode = useCallback(
    async (url: string) => {
      await api.addPeer(nodeRef.current, url);
      notify("success", `Pair ajouté : ${api.normalizeNodeUrl(url)}`);
      await refresh();
    },
    [notify, refresh],
  );

  const transfer = useCallback(
    async (input: TransferInput) => {
      const current = walletRef.current;
      if (!current) throw new Error("Aucun portefeuille actif.");
      if (!current.addresses.includes(input.from)) {
        throw new Error("L'adresse d'envoi n'appartient pas à ce portefeuille.");
      }

      const tx = await api.sendTransaction(nodeRef.current, current.id, current.secret, {
        fromAddress: input.from,
        toAddress: input.to.trim(),
        amount: input.amount,
        changeAddress: input.from,
      });

      await refresh();
      return tx;
    },
    [refresh],
  );

  const requestFaucet = useCallback(
    async (amount?: number) => {
      const target = address || walletRef.current?.addresses[0] || "";
      if (!target) throw new Error("Choisissez une adresse.");

      const tx = await api.requestFaucet(nodeRef.current, target, amount);
      await refresh();
      return tx;
    },
    [address, refresh],
  );

  const txs = useMemo(
    () => collectWalletTxs(blocks, mempool, wallet?.addresses ?? []),
    [blocks, mempool, wallet],
  );

  const totals = useMemo(() => {
    const confirmed = txs.filter((tx) => tx.blockIndex !== null);
    return {
      received: confirmed
        .filter((tx) => tx.amount > 0)
        .reduce((sum, tx) => sum + tx.amount, 0),
      sent: Math.abs(
        confirmed
          .filter((tx) => tx.amount < 0)
          .reduce((sum, tx) => sum + tx.amount, 0),
      ),
      count: confirmed.length,
      pending: txs.filter((tx) => tx.blockIndex === null).length,
    };
  }, [txs]);

  useEffect(() => {
    const inBlocks = new Set(
      blocks.flatMap((block) => block.transactions.map((tx) => tx.id)),
    );
    const pendingNow = new Set(
      txs.filter((tx) => tx.blockIndex === null).map((tx) => tx.id),
    );

    pendingRef.current.forEach((id) => {
      if (!pendingNow.has(id) && inBlocks.has(id)) {
        const blockIndex = blocks.find((block) =>
          block.transactions.some((tx) => tx.id === id),
        )?.index;
        notify(
          "success",
          `Transaction confirmée dans le bloc #${blockIndex ?? "?"}.`,
        );
      }
    });

    pendingRef.current = new Set(
      [...pendingNow].filter((id) => !inBlocks.has(id)),
    );
  }, [blocks, txs, notify]);

  const value: AppContextValue = {
    nodeUrl,
    connected,
    checkingNode,
    blocks,
    mempool,
    peers,
    wallet,
    wallets,
    address,
    balances,
    balance: address ? balances[address] ?? null : null,
    txs,
    totals,
    loading,
    lastSync,
    toast,
    connectNode,
    createWallet,
    restoreWallet,
    lockWallet,
    selectAddress,
    selectWallet,
    refresh,
    addPeerToNode,
    transfer,
    requestFaucet,
    notify,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp(): AppContextValue {
  const context = useContext(AppContext);
  if (!context) throw new Error("useApp doit être utilisé dans AppProvider.");
  return context;
}
