// 戦没者を慰霊する神社。地図と参拝帳には載せるが、遊びの報酬や写しの対象にはしない

/** 「護国八幡宮」のように、慰霊のためではない古い八幡宮は含めない */
export const isMemorialShrine = (name: string): boolean =>
  /靖[国國]神社|護[国國]神社|招魂神?社|忠魂社|忠霊社/.test(name);
