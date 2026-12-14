/**
 * Armazenamento do navegador que nunca derruba a loja.
 *
 * localStorage e sessionStorage podem falhar de vários jeitos: o navegador recusa o acesso (só ler `window.localStorage`
 * já lança SecurityError em navegadores embutidos de apps e com os cookies bloqueados), a cota é zero (modo privado de
 * Safari antigo) ou o armazenamento está cheio. Aqui toda leitura e escrita é protegida: quando o navegador recusa, o valor
 * fica na memória da aba (vale até a página recarregar), que é melhor do que perder o carrinho no meio da compra.
 *
 * Tem a mesma forma que o zustand espera de um `storage` (getItem, setItem, removeItem), então o carrinho usa direto.
 */
export type SafeStorage = {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
};

/**
 * `open` devolve o armazenamento do navegador ou null (e pode lançar: o navegador recusou). `useMemory` desliga o plano B
 * em memória no servidor, onde um valor guardado vazaria de um visitante para outro.
 */
export function createSafeStorage(open: () => Storage | null, useMemory = true): SafeStorage {
  /** Só guarda o que o navegador recusou gravar. */
  const memory = new Map<string, string>();
  return {
    getItem(key) {
      if (memory.has(key)) return memory.get(key) ?? null;
      try {
        return open()?.getItem(key) ?? null;
      } catch {
        return null;
      }
    },
    setItem(key, value) {
      try {
        const store = open();
        if (store) {
          store.setItem(key, value);
          memory.delete(key);
          return;
        }
      } catch {
        // cheio ou bloqueado: cai para a memória
      }
      if (useMemory) memory.set(key, value);
    },
    removeItem(key) {
      memory.delete(key);
      try {
        open()?.removeItem(key);
      } catch {
        // bloqueado: já saiu da memória, não há mais nada a apagar
      }
    },
  };
}

const inBrowser = typeof window !== "undefined";

function browserStorage(kind: "localStorage" | "sessionStorage"): () => Storage | null {
  return () => (inBrowser ? window[kind] : null);
}

/** localStorage sem exceção: carrinho, formulário do checkout, origem da visita. */
export const safeLocal: SafeStorage = createSafeStorage(browserStorage("localStorage"), inBrowser);
/** sessionStorage sem exceção. */
export const safeSession: SafeStorage = createSafeStorage(browserStorage("sessionStorage"), inBrowser);
