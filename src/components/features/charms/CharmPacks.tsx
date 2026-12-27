import React, { useEffect } from 'react';
import { CHARM_PACKS, getCharmName, parseCharm } from '../../../constants/charms';
import { useBilling } from '../../../hooks/useBilling';
import { ShrineGame } from '../../../hooks/useShrineGame';
import { countCharm, hasCharmPack } from '../../../utils/charms';
import { PartThumb } from '../../common/PartList';

/** 買い切りの組。中身はすべて見せる */
const CharmPacks: React.FC<{ game: ShrineGame }> = ({ game }) => {
  const { isAvailable, snapshot, offers, isBusy, message, purchase, restore } = useBilling();
  const { state, receiveCharmPacks } = game;
  // 買ったか、以前のお求めが確かめられたら、手もとに入れる
  useEffect(() => receiveCharmPacks(), [snapshot, receiveCharmPacks]);

  return (
    <section className="charm-packs">
      <h2>縁起物の組</h2>
      <p>
        {isAvailable ? '' : '販売の準備中です。'}
        中身を見て選ぶ、一度の買い切りです。どの品も、毎日のおみくじでも授かります。
      </p>
      {CHARM_PACKS.map(({ id, name, note, items }) => {
        const productKey = `charm_${id}`;
        const offer = offers.find(item => item.productKey === productKey);
        const kept = items.filter(item => countCharm(state, item) > 0).length;
        return (
          <article key={id}>
            <h3>
              {name}
              <small>{note}</small>
            </h3>
            <ul>
              {items.map(item => {
                const found = parseCharm(item);
                return (
                  <li key={item}>
                    <PartThumb id={item} size={72} />
                    <span>{found && getCharmName(found.charm, found.look)}</span>
                  </li>
                );
              })}
            </ul>
            {hasCharmPack(state, id) ? (
              <p className="charm-pack-owned">求めた組です。4つとも手もとに届きました</p>
            ) : (
              <>
                {kept > 0 && <p className="charm-pack-owned">4つのうち{kept}つは、もう持っています。求めると、同じ品がもう1つ増えます</p>}
                {offer && (
                  <button type="button" className="button" disabled={isBusy} onClick={() => purchase(productKey)}>
                    {offer.priceText}で求める
                  </button>
                )}
              </>
            )}
          </article>
        );
      })}
      {isAvailable && (
        <button type="button" className="charm-restore" disabled={isBusy} onClick={restore}>
          以前のお求めを確かめる
        </button>
      )}
      {message && <p role="status">{message}</p>}
    </section>
  );
};

export default CharmPacks;
