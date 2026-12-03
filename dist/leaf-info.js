(() => {
  'use strict';

  window.BaroLeafInfo = {
    fields(item, layer) {
      const leaf = item.leafDetails?.[layer] || {};
      const variety = leaf.variety || (leaf.varietyFamily && leaf.varietyFamily + ' (세부 품종 미확인)');
      const fields = [
        ['산지', leaf.origin || '산지 미확인'],
        ['품종', variety || '세부 품종 미확인']
      ];
      if (leaf.character) fields.push(['특징', leaf.character]);
      if (!leaf.origin && !variety && !leaf.character && item[layer]) fields.push(['공개 표기', item[layer]]);
      return fields;
    }
  };
})();
