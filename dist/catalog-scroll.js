(() => {
  'use strict';

  // Empty rows retain their measured height so the document keeps its native scrollbar.
  function createCatalogScroll(grid, moreButton, cardHTML) {
    const firstBatch = 12;
    const nextBatch = 24;
    let entries = [];
    let rows = [];
    let mounted = new Set();
    let shown = 0;
    let columns = 1;
    let width = 0;
    let estimatedHeight = 280;
    let frame = 0;
    let active = false;

    const visible = () => active && !grid.closest('[hidden]');
    const rowOf = index => Math.floor(index / columns);
    const topOf = element => element.getBoundingClientRect().top;
    const viewportHeight = () => document.documentElement.clientHeight || window.innerHeight;

    function schedule() {
      if (visible() && !frame) frame = requestAnimationFrame(renderWindow);
    }

    function updateLimit() {
      moreButton.parentElement.hidden = shown >= entries.length;
      grid.dataset.loaded = String(shown);
    }

    function fill(rowIndex) {
      const row = rows[rowIndex];
      if (!row || mounted.has(rowIndex)) return;
      const start = rowIndex * columns;
      const end = Math.min(shown, start + columns);
      row.innerHTML = entries.slice(start, end).map((entry, i) => cardHTML(entry, start + i, entries.length)).join('');
      row.style.height = '';
      mounted.add(rowIndex);
    }

    function expose(limit) {
      const previous = shown;
      shown = Math.min(entries.length, Math.max(shown, limit));
      if (previous && previous % columns && previous < shown && mounted.has(rowOf(previous - 1))) {
        const end = Math.min(shown, previous + columns - previous % columns);
        rows[rowOf(previous - 1)].insertAdjacentHTML('beforeend',
          entries.slice(previous,end).map((entry,i) => cardHTML(entry,previous+i,entries.length)).join(''));
      }
      const fragment = document.createDocumentFragment();
      const rowCount = Math.ceil(shown / columns);
      while (rows.length < rowCount) {
        const row = document.createElement('div');
        row.className = 'catalog-row';
        row.setAttribute('role','presentation');
        row.style.height = estimatedHeight + 'px';
        rows.push(row);
        fragment.append(row);
      }
      grid.append(fragment);
      updateLimit();
    }

    function rebuild(limit) {
      width = grid.clientWidth;
      columns = parseInt(getComputedStyle(grid).getPropertyValue('--catalog-columns'),10) || 1;
      grid.replaceChildren();
      rows = [];
      mounted = new Set();
      shown = 0;
      if (entries.length) {
        expose(Math.min(columns,limit));
        fill(0);
        estimatedHeight = rows[0].getBoundingClientRect().height || estimatedHeight;
        expose(limit);
      } else {
        updateLimit();
      }
    }

    // Binary searches read only the few row boundaries needed for the current viewport.
    function firstEndingAfter(y) {
      let low = 0, high = rows.length;
      while (low < high) {
        const mid = (low + high) >>> 1;
        if (rows[mid].getBoundingClientRect().bottom <= y) low = mid + 1;
        else high = mid;
      }
      return low;
    }

    function bringBack(anchor, focus = false) {
      if (!anchor || !entries.length) return false;
      const index = entries.findIndex(entry => entry.row === anchor.id);
      if (index < 0) return false;
      if (index >= shown) expose(firstBatch + nextBatch * Math.ceil((index + 1 - firstBatch) / nextBatch));
      const rowIndex = rowOf(index);
      fill(rowIndex);
      const row = rows[rowIndex];
      const minY = 1 - row.getBoundingClientRect().height;
      const y = Math.max(minY, Math.min(anchor.top, viewportHeight() - 44));
      window.scrollBy(0, topOf(row) - y);
      if (focus) row.querySelector('[data-open="'+anchor.id+'"]')?.focus({preventScroll:true});
      return true;
    }

    function renderWindow() {
      if (frame) cancelAnimationFrame(frame);
      frame = 0;
      if (!visible() || !rows.length) return;
      if (grid.clientWidth !== width) {
        const topIndex = Math.min(firstEndingAfter(0), rows.length - 1);
        const oldTop = topOf(rows[topIndex]);
        const anchor = oldTop <= 0 || topIndex > 0 ? {id:entries[topIndex * columns].row, top:oldTop} : null;
        const focused = document.activeElement?.closest('#grid [data-open], #grid [data-save], #grid [data-compare-toggle]');
        const focusedKey = focused && ['data-open','data-save','data-compare-toggle'].find(key => focused.hasAttribute(key));
        const focusedValue = focusedKey && focused.getAttribute(focusedKey);
        rebuild(shown);
        if (anchor) bringBack(anchor);
        if (focusedKey) {
          const index = entries.findIndex(e => e.row === Number(focusedValue));
          if (index >= 0) {
            fill(rowOf(index));
            rows[rowOf(index)].querySelector('['+focusedKey+'="'+focusedValue+'"]')?.focus({preventScroll:true});
          }
        }
      }
      const height = viewportHeight();
      const buffer = Math.min(600, Math.max(240,height * .65));
      const first = firstEndingAfter(-buffer);
      const anchorIndex = firstEndingAfter(0);
      const anchor = rows[anchorIndex];
      const anchorTop = anchor && topOf(anchor);
      const preserveAnchor = anchor && (anchorTop <= 0 || anchorIndex > 0);
      let end = first;
      while (end < rows.length && topOf(rows[end]) < height + buffer) end++;

      const evicted = [];
      for (const index of mounted) {
        const row = rows[index];
        if ((index < first || index >= end) && !row.contains(document.activeElement)) {
          evicted.push([index,row.getBoundingClientRect().height]);
        }
      }
      for (const [index,measured] of evicted) {
        rows[index].style.height = measured + 'px';
        rows[index].replaceChildren();
        mounted.delete(index);
      }
      let inserted = false;
      for (let index = first; index < end; index++) {
        if (!mounted.has(index)) { fill(index); inserted = true; }
      }
      if (inserted && preserveAnchor) {
        const drift = topOf(anchor) - anchorTop;
        if (Math.abs(drift) >= 1) window.scrollBy(0,drift);
      }
      if (shown < entries.length && grid.getBoundingClientRect().bottom <= height + Math.min(300,height * .35)) {
        if (end > first) estimatedHeight = rows[end - 1].getBoundingClientRect().height || estimatedHeight;
        expose(shown + nextBatch);
        // The first new row may already be on screen after a fast swipe.
        renderWindow();
      } else if (inserted) {
        // A newly measured multiline title can change the remaining visible range.
        schedule();
      }
    }

    function setItems(next, emptyHTML, {preserve=false, anchor=null, fallbackY=0} = {}) {
      active = true;
      const same = preserve && next.length === entries.length && next.every((entry,i) => entry.row === entries[i].row);
      const limit = preserve ? Math.max(firstBatch,shown) : firstBatch;
      entries = next;
      if (!same || grid.clientWidth !== width) rebuild(limit);
      if (!entries.length) {
        grid.innerHTML = emptyHTML;
        if (anchor) grid.querySelector('button')?.focus({preventScroll:true});
        return;
      }
      if (anchor && !entries.some(entry=>entry.row===anchor.id) && Number.isInteger(anchor.index)) {
        const neighbor = entries[Math.max(0,Math.min(anchor.index,entries.length-1))];
        anchor = {id:neighbor.row,top:anchor.top};
      }
      if (anchor && !bringBack(anchor,true)) window.scrollTo(0,fallbackY);
      renderWindow();
      if (anchor) bringBack(anchor,true);
    }

    function suspend() {
      active = false;
      if (frame) cancelAnimationFrame(frame);
      frame = 0;
    }

    moreButton.addEventListener('click', () => {
      const entry = entries[shown];
      if (!entry) return;
      expose(shown + nextBatch);
      bringBack({id:entry.row,top:16},true);
      renderWindow();
    });

    grid.addEventListener('keydown', event => {
      if (event.key !== 'Tab' || event.altKey || event.ctrlKey || event.metaKey) return;
      const row = event.target.closest('.catalog-row');
      if (!row) return;
      const action = 'a[href],button:not([disabled])';
      const controls = row.querySelectorAll(action);
      if (event.target !== (event.shiftKey ? controls[0] : controls[controls.length-1])) return;
      const nextRow = rows.indexOf(row) + (event.shiftKey ? -1 : 1);
      if (nextRow < 0 || nextRow * columns >= entries.length || mounted.has(nextRow)) return;
      event.preventDefault();
      if (nextRow * columns >= shown) expose(shown + nextBatch);
      fill(nextRow);
      const targets = rows[nextRow].querySelectorAll(action);
      (event.shiftKey ? targets[targets.length-1] : targets[0]).focus();
      schedule();
    });
    window.addEventListener('scroll',schedule,{passive:true});
    window.addEventListener('resize',schedule,{passive:true});
    if ('ResizeObserver' in window) {
      new ResizeObserver(schedule).observe(grid);
    }
    document.fonts?.ready.then(schedule);
    return {setItems,suspend};
  }
  window.createCatalogScroll = createCatalogScroll;
})();
