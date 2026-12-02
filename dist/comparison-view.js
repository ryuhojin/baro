(() => {
  'use strict';

  const publishers = ['Cigar Aficionado', 'halfwheel', 'Blind Man’s Puff'];
  const phases = [['foot', '초반'], ['body', '중반'], ['head', '후반']];
  const layers = [['wrapper', '래퍼 · 겉잎'], ['binder', '바인더 · 중간잎'], ['filler', '필러 · 속잎']];
  const boundDialogs = new WeakSet();

  function node(tag, className, text) {
    const result = document.createElement(tag);
    if (className) result.className = className;
    if (text != null) result.textContent = text;
    return result;
  }

  function missing(text = '미확인') {
    return node('span', 'compare-missing', text);
  }

  function headingFor(item) {
    const heading = node('th', 'compare-product');
    heading.id = 'compare-product-' + item.row;
    heading.scope = 'col';
    heading.dataset.compareColumn = item.row;
    heading.setAttribute('role', 'columnheader');
    if (item.brand) heading.append(node('span', 'compare-brand', item.brand));
    heading.append(node('span', 'compare-name', item.name || item.koName));
    return heading;
  }

  function photoFor(item, imageURL) {
    const frame = node('div', 'compare-photo');
    const fallback = node('span', 'compare-photo-fallback', '제품 사진 미등록');
    if (!item.image) {
      frame.append(fallback);
      return frame;
    }
    const photo = node('img');
    photo.alt = '';
    photo.decoding = 'async';
    photo.addEventListener('error', () => frame.replaceChildren(fallback), {once:true});
    photo.src = imageURL(item.image);
    frame.append(photo);
    return frame;
  }

  function overallNotes(item) {
    const official = item.officialNotes || [];
    const reviews = item.reviewOverall || [];
    const preset = item.generalSourceKind === 'distributor' ? [...reviews, ...official] : [...official, ...reviews];
    const notes = [...new Set([...preset, ...(item.notes || [])].map(note => note.ko || note.en).filter(Boolean))];
    if (!notes.length) return missing('확인된 노트 없음');
    const list = node('ul', 'compare-notes');
    for (const label of notes.slice(0, 5)) list.append(node('li', '', label));
    return list;
  }

  function stageFor(item, key) {
    const stage = item.stages?.find(part => part.phase === key && (part.summary || part.notes?.length));
    if (!stage) return missing('구간 노트 없음');
    const cell = node('div', 'compare-stage');
    cell.append(node('p', '', stage.summary || stage.notes.map(note => note.ko || note.en).filter(Boolean).join(' · ')));
    const credit = stage.sourceKind === 'review' ? (stage.publications || []).join(' · ') :
      stage.sourceKind === 'distributor' ? '유통사' : '제조사';
    if (credit) cell.append(node('small', 'compare-credit', credit));
    return cell;
  }

  function leafFor(item, key) {
    const leaf = item.leafDetails?.[key] || {};
    if (!leaf.origin && !leaf.variety && !leaf.character && !item[key]) return missing('공식 자료 미확인');
    const block = node('dl', 'compare-leaf');
    const add = (label, value) => {
      const valueNode = node('dd');
      valueNode.append(value || missing());
      block.append(node('dt', '', label), valueNode);
    };
    add('산지', leaf.origin);
    add('품종', leaf.variety);
    if (!leaf.variety && leaf.character) add('특징', leaf.character);
    if (!leaf.origin && !leaf.variety && !leaf.character && item[key]) add('공개 표기', item[key]);
    return block;
  }

  function scoreFor(records, publisher) {
    const record = records.find(review => review.publisher === publisher && Number.isFinite(review.score));
    if (!record) return missing('평점 미확인');
    const score = node('span', 'compare-score');
    score.append(node('strong', '', record.score), node('small', '', '/ 100'));
    return score;
  }

  function section(table, title) {
    const body = table.createTBody();
    body.setAttribute('role', 'rowgroup');
    const row = body.insertRow();
    row.setAttribute('role', 'row');
    const cell = node('th', 'compare-section');
    cell.colSpan = 3;
    cell.setAttribute('role', 'rowheader');
    cell.append(node('h3', '', title));
    row.append(cell);
    return body;
  }

  function addRow(body, key, label, entries, valueFor) {
    const row = body.insertRow();
    row.setAttribute('role', 'row');
    const labelCell = node('th', 'compare-attribute', label);
    labelCell.id = 'compare-attribute-' + key;
    labelCell.scope = 'row';
    labelCell.setAttribute('role', 'rowheader');
    row.append(labelCell);
    for (const item of entries) {
      const cell = row.insertCell();
      cell.setAttribute('role', 'cell');
      cell.dataset.compareColumn = item.row;
      cell.headers = 'compare-product-' + item.row + ' ' + labelCell.id;
      const value = valueFor(item);
      cell.append(value == null || value === '' ? missing() : value);
    }
    return row;
  }

  function makeTable(entries, reviews, imageURL) {
    const table = node('table', 'compare-table');
    table.setAttribute('role', 'table');
    const caption = table.createCaption();
    caption.className = 'compare-sr';
    caption.textContent = entries.map(item => item.name || item.koName).join(' · ') + ' 비교';
    const columns = node('colgroup');
    columns.append(node('col', 'compare-label-col'), node('col'), node('col'));
    table.append(columns);
    const head = table.createTHead();
    head.setAttribute('role', 'rowgroup');
    const top = head.insertRow();
    top.setAttribute('role', 'row');
    const corner = node('th', 'compare-corner', '비교 항목');
    corner.scope = 'col';
    corner.setAttribute('role', 'columnheader');
    top.append(corner, ...entries.map(headingFor));

    const products = table.createTBody();
    products.setAttribute('role', 'rowgroup');
    const photoRow = addRow(products, 'photo', '제품 사진', entries, item => photoFor(item, imageURL));
    photoRow.className = 'compare-photo-row';
    const specs = section(table, '기본 정보');
    for (const [key, label] of [['country','제조국'], ['company','회사'], ['strengthLabel','강도'], ['vitola','비톨라 · 규격'], ['lengthMm','길이'], ['ring','링 게이지']]) {
      addRow(specs, key, label, entries, item => {
        if (key === 'lengthMm' && item.lengthMm) return item.lengthMm + ' mm';
        if (key === 'strengthLabel' && !item.strengthLabel && Number.isFinite(item.strength)) return item.strength + ' / 5';
        return item[key];
      });
    }

    const flavors = section(table, '플레이버 노트');
    addRow(flavors, 'overall', '대표 향미', entries, overallNotes);
    for (const [key, label] of phases) {
      if (entries.some(item => item.stages?.some(part => part.phase === key && (part.summary || part.notes?.length)))) {
        addRow(flavors, key, label, entries, item => stageFor(item, key));
      }
    }

    const blend = section(table, '담뱃잎 구성');
    for (const [key, label] of layers) addRow(blend, key, label, entries, item => leafFor(item, key));

    const scores = section(table, '전문지 평점');
    for (const [index, publisher] of publishers.entries()) {
      addRow(scores, 'rating-' + index, publisher, entries, item => scoreFor(reviews.get(item.row) || [], publisher));
    }
    return table;
  }

  function bindBackdrop(dialog) {
    if (boundDialogs.has(dialog)) return;
    boundDialogs.add(dialog);
    let beganOutside = false;
    function outside(event) {
      const box = dialog.getBoundingClientRect();
      return event.target === dialog && (event.clientX < box.left || event.clientX > box.right ||
        event.clientY < box.top || event.clientY > box.bottom);
    }
    dialog.addEventListener('pointerdown', event => { beganOutside = outside(event); });
    dialog.addEventListener('pointercancel', () => { beganOutside = false; });
    dialog.addEventListener('click', event => {
      if (beganOutside && outside(event)) dialog.close();
      beganOutside = false;
    });
    dialog.addEventListener('close', () => { beganOutside = false; });
  }

  function open(dialog, entries, {reviews = new Map(), imageURL = path => path} = {}) {
    if (!dialog || entries?.length !== 2 || entries[0].row === entries[1].row) return;
    const header = node('header', 'compare-topbar');
    const title = node('h2', '', '시가 비교');
    title.id = 'comparison-heading';
    const form = node('form');
    form.method = 'dialog';
    const close = node('button', 'compare-close', '닫기');
    close.type = 'submit';
    close.value = 'close';
    close.autofocus = true;
    close.setAttribute('aria-label', '시가 비교 닫기');
    const cross = node('span', 'compare-cross', '×');
    cross.setAttribute('aria-hidden', 'true');
    close.prepend(cross);
    form.append(close);
    header.append(title, form);
    const scroller = node('div', 'compare-scroll');
    scroller.tabIndex = 0;
    scroller.setAttribute('role', 'region');
    scroller.setAttribute('aria-label', '두 시가의 비교표');
    scroller.append(makeTable(entries, reviews, imageURL));
    dialog.replaceChildren(header, scroller);
    dialog.setAttribute('aria-labelledby', title.id);
    bindBackdrop(dialog);
    if (!dialog.open) dialog.showModal();
  }

  window.BaroCompareView = {open};
})();
