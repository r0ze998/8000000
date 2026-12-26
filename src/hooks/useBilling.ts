import { useCallback, useEffect, useState } from 'react';
import { EntitlementSnapshot, PurchaseResult, StoreOffer } from '../types/billing';
import { createBillingProvider, loadSnapshot, refreshEntitlements, saveSnapshot } from '../utils/billing';

/** 店の鍵が決まるまでは、どこでも何も買えない */
const provider = createBillingProvider();

const MESSAGES: Record<PurchaseResult['status'], string | null> = {
  done: 'お求めいただき、ありがとうございます',
  cancelled: null,
  pending: '承認を待っています。済むと、使えるようになります',
  unavailable: 'いまは店につながりません',
  failed: '手続きを終えられませんでした。代金がかかったかは、店の履歴で確かめてください'
};

/** 買ったものと、店の値段。店につながらなければ offers は空のまま */
export function useBilling() {
  const [snapshot, setSnapshot] = useState<EntitlementSnapshot>(loadSnapshot);
  const [offers, setOffers] = useState<StoreOffer[]>([]);
  const [isBusy, setIsBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!provider.isAvailable) return undefined;
    let isActive = true;
    refreshEntitlements(provider).then(next => isActive && setSnapshot(next));
    provider.listOffers().then(
      next => isActive && setOffers(next),
      error => console.warn('店の値段を読めませんでした:', error)
    );
    return () => {
      isActive = false;
    };
  }, []);

  const settle = useCallback(async (task: () => Promise<PurchaseResult>, doneMessage?: string) => {
    setIsBusy(true);
    setMessage(null);
    const result = await task();
    if (result.status === 'done') {
      saveSnapshot(result.snapshot);
      setSnapshot(result.snapshot);
    }
    setMessage(result.status === 'done' && doneMessage ? doneMessage : MESSAGES[result.status]);
    setIsBusy(false);
  }, []);

  return {
    isAvailable: provider.isAvailable,
    snapshot,
    offers,
    isBusy,
    message,
    purchase: (productKey: string) => settle(() => provider.purchase(productKey)),
    restore: () => settle(() => provider.restore(), '以前のお求めを確かめました')
  };
}

export default useBilling;
