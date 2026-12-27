import React from 'react';
import { isInPeriod, listPack, PACKS } from '../../../constants/wear';
import type { useBilling } from '../../../hooks/useBilling';
import { WearId } from '../../../types';
import { PartThumb } from '../../common/PartList';

interface PackListProps {
  billing: ReturnType<typeof useBilling>;
  owned: Set<WearId>;
  onTry: (id: WearId) => void;
}

/** 買い切りの組。中身はすべて見せて、着けてから決められる。店につながらないあいだは、糸で仕立てる品の一覧になる */
const PackList: React.FC<PackListProps> = ({ billing, owned, onTry }) => {
  const { isAvailable, offers, isBusy, message, purchase, restore } = billing;
  return (
    <section className="avatar-packs">
      <h3>装いの組</h3>
      <p>
        {isAvailable
          ? '一度の買い切りで、4つがそろいます。くじはありません。糸で1つずつ仕立てることもできます。'
          : '着けてみて、気に入ったものを、糸で1つずつ仕立てられます。'}
      </p>
      {PACKS.map(({ id, name, note }) => {
        const items = listPack(id);
        const productKey = `pack_${id}`;
        const offer = offers.find(item => item.productKey === productKey);
        const kept = items.filter(item => owned.has(item.id)).length;
        const isOwned = items.every(item => owned.has(item.id));
        const isOnSale = items.every(item => isInPeriod(item, Date.now()));
        return (
          <article key={id}>
            <h4>
              {name}
              <small>{note}</small>
            </h4>
            <div className="avatar-pack-items">
              {items.map(item => (
                <button key={item.id} type="button" aria-label={`${item.name}を着けてみる`} onClick={() => onTry(item.id)}>
                  <PartThumb id={`wear-${item.id}`} size={56} />
                </button>
              ))}
            </div>
            {kept > 0 && !isOwned && <p className="avatar-pack-owned">{items.length}つのうち{kept}つは、もう手もとにあります</p>}
            {isOwned ? (
              <p className="avatar-pack-owned">手もとにあります</p>
            ) : (
              offer && isOnSale && (
                <button type="button" className="button" disabled={isBusy} onClick={() => purchase(productKey)}>
                  {offer.priceText}で求める
                </button>
              )
            )}
          </article>
        );
      })}
      {isAvailable && (
        <button type="button" className="avatar-restore" disabled={isBusy} onClick={restore}>
          以前のお求めを確かめる
        </button>
      )}
      {message && <p role="status">{message}</p>}
    </section>
  );
};

export default PackList;
