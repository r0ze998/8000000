-- 縁起物の組。中身はすべて見せる買い切りで、同じ品はおみくじでも授かる。
-- 番号は src/constants/products.ts と同じ。定期購入（杜の会）には含めない
insert into public.products (product_key, kind, period, name, description, entitlement_keys) values
  ('charm_akinai', 'one_time', null, '縁起物の組 商い繁盛', '招き猫（金）、打ち出の小槌（黒）、福助（空色）、信楽の狸（茶）', array['pack:engi-akinai']),
  ('charm_gangu', 'one_time', null, '縁起物の組 郷土玩具', '張り子の虎（白）、こけし（ろくろ縞）、赤べこ、鳩笛（青）', array['pack:engi-gangu']),
  ('charm_kazari', 'one_time', null, '縁起物の組 季節の飾り', '風車（五色）、盆栽（桜）、風鈴（金魚）、手まり（紅）', array['pack:engi-kazari']);
