(async () => {
  'use strict';

  const $ = s => document.querySelector(s);
  const isText = value => typeof value === 'string' && value.trim().length > 0;
  const optionalList = (value,valid) => value == null || (Array.isArray(value) && value.every(valid));
  const isObject = value => value !== null && typeof value === 'object' && !Array.isArray(value);
  const isRow = value => Number.isSafeInteger(value) && value > 0;
  const listFields = ['row','brand','name','koName','storePick','status'];
  const stockStatuses = new Set(['입고','품절','삭제']);
  function joinCatalog(list, details) {
    if (!Array.isArray(list) || !isObject(details)) throw new Error('Expected an inventory array and details object');
    for (const key of Object.keys(details)) {
      if (!isRow(Number(key)) || String(Number(key)) !== key) throw new Error('Invalid detail ID: '+key);
    }
    const ids = new Set();
    const note = value => isText(value?.ko) && isText(value?.family) && (value.en == null || typeof value.en === 'string');
    const stage = value => ['foot','body','head'].includes(value?.phase) && optionalList(value.notes,note) &&
      optionalList(value.publications,isText);
    const reference = value => isText(value?.label) && /^https?:\/\//i.test(value.url);
    const review = value => isText(value?.publisher) && Number.isFinite(value.score) && value.score >= 0 && value.score <= 100;
    const visible = [];
    for (const [index, entry] of list.entries()) {
      if (!isObject(entry) || !isRow(entry.row) || ids.has(entry.row) || !isText(entry.brand) || !isText(entry.name) ||
          ('koName' in entry && typeof entry.koName !== 'string') || ('storePick' in entry && typeof entry.storePick !== 'boolean') ||
          ('status' in entry && !stockStatuses.has(entry.status))) {
        throw new Error('Invalid inventory entry at array position '+index);
      }
      ids.add(entry.row);
      if (entry.status === '삭제') continue;
      const detail = Object.hasOwn(details, entry.row) ? details[entry.row] : {};
      if (!isObject(detail) || listFields.some(key => Object.hasOwn(detail, key)) ||
          !optionalList(detail.notes,note) || !optionalList(detail.flavoringNotes,note) || !optionalList(detail.officialNotes,note) || !optionalList(detail.reviewOverall,note) ||
          !optionalList(detail.stages,stage) || !optionalList(detail.flavorReferences,reference) || !optionalList(detail.reviews,review)) {
        throw new Error('Invalid details for cigar '+entry.row);
      }
      visible.push({...detail, ...entry, status:entry.status ?? '입고'});
    }
    return visible;
  }
  async function fetchData(file) {
    const response = await fetch('./data/'+file, {cache:'no-cache'});
    if (!response.ok) throw new Error(file+' returned '+response.status);
    return response.json();
  }
  async function readCatalog() {
    const list = document.getElementById('catalog-json');
    const details = document.getElementById('cigar-details-json');
    if (list || details) {
      if (!list || !details) throw new Error('Incomplete embedded cigar catalog');
      return joinCatalog(JSON.parse(list.textContent), JSON.parse(details.textContent));
    }
    const [inventory, byId] = await Promise.all([fetchData('cigars.json'), fetchData('cigar-details.json')]);
    return joinCatalog(inventory, byId);
  }
  async function loadCatalog() {
    const message = $('#catalog-message');
    const retry = $('#catalog-retry');
    for (;;) {
      retry.hidden = true;
      message.textContent = '시가 목록을 불러오는 중입니다.';
      try {
        return await readCatalog();
      } catch (error) {
        console.error('BARO catalog:', error.message);
        message.textContent = location.protocol === 'file:' && !document.getElementById('catalog-json')
          ? '매장 기기에서는 BARO-CIGAR-LIST.html을 열어 주세요.'
          : '시가 목록을 불러오지 못했습니다. 다시 시도해 주세요.';
        retry.hidden = false;
        await new Promise(resolve => retry.addEventListener('click',resolve,{once:true}));
      }
    }
  }
  const records = await loadCatalog();
  const paths = {
    compare:'<rect x="2.7" y="5" width="7.6" height="14" rx="1.6"/><rect x="13.7" y="5" width="7.6" height="14" rx="1.6"/><path d="M5.5 9h2M16.5 9h2"/>',
    bookmark:'<path d="M6.5 4.5h11v15l-5.5-3.7-5.5 3.7z"/>',
    search:'<circle cx="10.6" cy="10.6" r="6.8"/><path d="m16 16 4.5 4.5"/>',
    x:'<path d="m6 6 12 12M18 6 6 18"/>',
    down:'<path d="m6 9 6 6 6-6"/>',
    prev:'<path d="m14.5 5-7 7 7 7"/>',
    next:'<path d="m9.5 5 7 7-7 7"/>',
    globe:'<circle cx="12" cy="12" r="9"/><ellipse cx="12" cy="12" rx="4.3" ry="9"/><path d="M3.5 9h17M3.5 15h17"/>',
    pin:'<path d="M19 10c0 5-7 11-7 11S5 15 5 10a7 7 0 1 1 14 0Z"/><circle cx="12" cy="10" r="2.3"/>',
    book:'<rect x="5" y="3.5" width="14" height="17" rx="1.8"/><path d="M8 3.5v17M10.5 8h5M10.5 11h4"/>',
    band:'<path d="m3 8 6-1.5C10 4.4 14 4.4 15 6.5L21 8v8l-6 1.5c-1 2.1-5 2.1-6 0L3 16Z"/><circle cx="12" cy="12" r="3"/>',
    wheel:'<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="3"/><path d="M12 3v6m3 3h6M12 15v6m-3-9H3m2.6-6.4 4.3 4.3m4.2 4.2 4.3 4.3m0-12.8-4.3 4.3m-4.2 4.2-4.3 4.3"/>',
    sort:'<path d="M4 6h16M4 12h11M4 18h6"/>',
    size:'<path d="m3.4 15.4 12-12 5.2 5.2-12 12-5.2-5.2zm3-3 2.2 2.2m1-5.4 2.3 2.3m1-5.5 2.3 2.3"/>',
    external:'<path d="M14 4h6v6m-.5-5.5-9.7 9.7M11 5H5v14h14v-6"/>'
  };
  const icon = key => '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true">'+(paths[key]||'')+'</svg>';
  document.querySelectorAll('[data-icon]').forEach(el => { el.innerHTML = icon(el.dataset.icon); });
  const esc = x => String(x ?? '').replace(/[&<>"']/g, c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const norm = text => String(text??'').normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^\p{L}\p{N}]/gu,'');
  const families = window.CigarWheel.families;
  const aliases = {
    'Arturo Fuente':'아르투로 푸엔테 아투로 푸엔테','Liga Privada':'리가 프리바다','Rocky Patel':'로키 파텔 록키 파텔','La Palina':'라 팔리나','Oliva':'올리바 올리바 시리즈','ACID':'애시드 애씨드','Deadwood':'데드우드','Perdomo':'페르도모','Padron':'파드론','Padrón':'파드론','Foundation':'파운데이션','Cavalier':'카발리에','My Father':'마이 파더 마이파더','Alec Bradley':'알렉 브래들리','Caldwell':'콜드웰','Nub':'넙 누브','El Septimo':'엘 셉티모','Dunbarton':'던바튼','God of Fire':'갓 오브 파이어','Diamond Crown':'다이아몬드 크라운','Plasencia':'플라센시아','Davidoff':'다비도프 다비도프 오브 제네바','Camacho':'카마초','Zino':'지노','La Flor Dominicana':'라 플로르 도미니카나','Romeo y Julieta':'로미오 이 훌리에타 로미오와 줄리엣','Punch':'펀치','Trinidad':'트리니다드','Cuaba':'쿠아바','H. Upmann':'에이치 업만 우프만','Montecristo':'몬테크리스토','Partagás':'파르타가스 파르타가스','Hoyo de Monterrey':'호요 데 몬테레이','Juan López':'후안 로페스','Bolívar':'볼리바르','Cohiba':'코히바','Drew Estate':'드류 에스테이트','Joya de Nicaragua':'호야 데 니카라과','Toscano':'토스카노','Atabey':'아타베이','Byron':'바이런','Vegueros':'베게로스','Lampert':'람페르트','BLACKENED':'블랙큰드'
  };
  const favoritesKey='baro-cigar-list-saved-v1';
  let saved = new Set();
  try {
    const persisted = JSON.parse(localStorage.getItem(favoritesKey) || localStorage.getItem('cigar-atlas-saved-v1') || '[]');
    if (Array.isArray(persisted)) saved = new Set(persisted.map(Number).filter(isRow));
  } catch {}
  const reviews = new Map(records.map(record => [record.row, record.reviews || []]));
  const items = records.map(record => {
    const timed = (record.stages || []).filter(stage => stage.phase && stage.notes?.length);
    const complete = timed.length === 3 && new Set(timed.map(stage => stage.phase)).size === 3;
    const noteIndex = new Map();
    for (const note of [...(record.notes || []), ...timed.flatMap(stage => stage.notes)]) {
      const key = window.CigarWheel.noteKey(note);
      if (!noteIndex.has(key)) noteIndex.set(key,note);
    }
    const item = {...record, notes:[...noteIndex.values()], stages:complete ? timed : []};
    if (item.lengthMm) {
      item.lengthLabel = item.lengthMm + ' mm' + (item.lengthInches ? ' (' + item.lengthInches + '인치)' : '');
    }
    const brandAliases = Object.entries(aliases)
      .filter(([key]) => norm(item.brand).includes(norm(key)) || norm(item.inventoryBrand).includes(norm(key)))
      .map(([,alias]) => alias);
    item.searchable = [item.name,item.koName,item.brand,item.inventoryName,item.inventoryBrand,...brandAliases,
      item.country,item.countryEn,item.company,item.vitola,item.wrapper,item.binder,item.filler,
      ...Object.values(item.leafDetails || {}).flatMap(value => Object.values(value || {})),
      ...[...item.notes,...(item.flavoringNotes || [])].flatMap(n => [n.ko,n.en,families[n.family]?.ko,families[n.family]?.en])]
      .filter(Boolean).map(norm).join('|');
    return item;
  });
  const byRow=new Map(items.map(x=>[x.row,x]));
  const visibleSavedCount = () => [...saved].filter(row => byRow.has(row)).length;
  const compareStorageKey = 'baro-cigar-list-compare-v1';
  const compareLimit = 2;
  let compareRows = [];
  try {
    const stored = JSON.parse(sessionStorage.getItem(compareStorageKey) || '[]');
    if (Array.isArray(stored)) {
      compareRows = [...new Set(stored.map(Number))].filter(row => byRow.has(row)).slice(0,compareLimit);
    }
  } catch {}
  const sortGroup = x => x.storePick ? 0 : x.image ? 1 : x.source ? 2 : 3;
  const catalogOrder = (a,b) => sortGroup(a)-sortGroup(b);
  const parseRoute=()=>{
    const [path,query='']=location.hash.slice(1).split('?');
    const params=new URLSearchParams(query);
    const isDetail=/^cigar\/\d+$/.test(path||'');
    const page=isDetail?'detail':['saved','wheel'].includes(path)?path:'library';
    const row=isDetail?Number(path.split('/')[1]):null;
    return {page,row,from:isDetail&&params.get('from')==='saved'?'saved':page==='saved'?'saved':'library',q:params.get('q')||'',brand:params.get('brand')||'',flavor:params.get('flavor')||'',note:params.get('note')||'',sort:params.get('sort')||''};
  };
  function routeURL(state, page=state.page, row=state.row) {
    const p=new URLSearchParams();
    if(page==='detail'&&state.from==='saved')p.set('from','saved');
    for(const k of ['q','brand','flavor','note','sort'])if(state[k])p.set(k,state[k]);
    const path=page==='detail'?'cigar/'+row:page;
    return '#'+path+(p.size?'?'+p:'');
  }
  let route=parseRoute(), list=[], priorListURL='', listScroll=0, listAnchor=null, fromList=false;
  const format=new Intl.Collator('ko',{numeric:true,sensitivity:'base'});
  function filtered(s) {
    const tokens=s.q.trim().split(/\s+/).filter(Boolean).map(norm);
    const filtered=items.filter(x=>(s.from!=='saved'||saved.has(x.row))&&(!s.brand||x.brand===s.brand)&&(!s.flavor||x.notes.some(n=>n.family===s.flavor))&&(!s.note||x.notes.some(n=>window.CigarWheel.noteKey(n)===s.note))&&tokens.every(t=>x.searchable.includes(t)));
    return filtered.sort((a,b)=>s.sort==='name'?format.compare(a.name,b.name):s.sort==='brand'?(format.compare(a.brand,b.brand)||format.compare(a.name,b.name)):catalogOrder(a,b));
  }
  function updateSavedCount(){
    const count = visibleSavedCount();
    $('#saved-count').hidden=!count;$('#saved-count').textContent=count;
  }
  const savedButton=x=>'<button type="button" class="save-btn" data-save="'+x.row+'" aria-pressed="'+saved.has(x.row)+'" aria-label="'+esc(x.name)+' 저장">'+icon('bookmark')+'</button>';
  const imageURL=x=>window.assetImages?.[x]||x;
  function compareLabel(item, selected) {
    return item.brand+' '+item.name+(selected?' 비교 목록에서 빼기':' 비교하기에 담기');
  }
  function compareButton(item) {
    const selected = compareRows.includes(item.row);
    const label = esc(compareLabel(item,selected));
    return '<button type="button" class="compare-toggle" data-compare-toggle="'+item.row+'" aria-pressed="'+
      selected+'" title="'+label+'" aria-label="'+label+'">'+icon('compare')+'</button>';
  }
  function itemActions(item) {
    return '<div class="item-actions">'+compareButton(item)+savedButton(item)+'</div>';
  }
  function comparisonSlot(item) {
    if (!item) {
      return '<div class="compare-slot compare-slot-empty">'+icon('compare')+'<span>한 개 더 선택</span></div>';
    }
    const name = esc(item.name);
    const thumb = item.image ? '<img src="'+esc(imageURL(item.image))+'" alt="">' : icon('band');
    return '<div class="compare-slot" data-compare-row="'+item.row+'"><span class="compare-thumb">'+thumb+'</span>'+
      '<div class="compare-slot-text"><span>'+esc(item.brand)+'</span><strong title="'+name+'">'+name+'</strong></div>'+
      '<button type="button" data-compare-remove="'+item.row+'" aria-label="'+esc(item.brand)+' '+name+' 비교 목록에서 빼기">'+icon('x')+'</button></div>';
  }
  let feedbackTimer;
  function showCompareFeedback(message) {
    clearTimeout(feedbackTimer);
    const region = $('#compare-feedback');
    region.textContent = message;
    if (message) feedbackTimer = setTimeout(() => { region.textContent = ''; }, 4200);
  }
  function syncComparison(feedback='') {
    const tray = $('#compare-tray');
    const show = compareRows.length > 0 && route.page !== 'wheel';
    tray.hidden = !show;
    document.body.classList.toggle('has-comparison',show);
    for (const button of document.querySelectorAll('[data-compare-toggle]')) {
      const row = Number(button.dataset.compareToggle);
      const selected = compareRows.includes(row);
      const label = compareLabel(byRow.get(row),selected);
      button.setAttribute('aria-pressed',String(selected));
      button.setAttribute('aria-label',label);
      button.title = label;
    }
    $('#compare-count').textContent = compareRows.length+' / '+compareLimit;
    showCompareFeedback(feedback);
    $('#open-comparison').disabled = compareRows.length !== compareLimit;
    if (show) {
      $('#compare-slots').innerHTML = Array.from({length:compareLimit},(_,index)=>
        comparisonSlot(byRow.get(compareRows[index]))).join('');
      document.body.style.setProperty('--compare-tray-height',tray.offsetHeight+'px');
    } else {
      $('#compare-slots').replaceChildren();
    }
  }
  function toggleComparison(row, fromTray=false) {
    const item = byRow.get(row);
    if (!item) return;
    const remove = compareRows.includes(row);
    if (!remove && compareRows.length === compareLimit) {
      showCompareFeedback('두 개까지 비교할 수 있어요. 하나를 빼 주세요.');
      return;
    }
    compareRows = remove ? compareRows.filter(id => id!==row) : [...compareRows,row];
    try { sessionStorage.setItem(compareStorageKey,JSON.stringify(compareRows)); } catch {}
    syncComparison(remove?'비교 목록에서 뺐어요.':'비교하기에 담겼어요.');
    if (fromTray) {
      const focusTarget = $('#compare-tray [data-compare-remove]') ||
        [...document.querySelectorAll('[data-compare-toggle="'+row+'"]')].find(el=>el.getClientRects().length) ||
        (route.page==='detail'?$('.detail-intro h1'):$('#collection-heading'));
      if (focusTarget) {
        if (!focusTarget.matches('button, [tabindex]')) focusTarget.tabIndex = -1;
        focusTarget.focus({preventScroll:true});
      }
    }
  }
  function art(x,tone=0,showSoldOut=false) {
    const shot=x.image?'<img class="product-shot" src="'+esc(imageURL(x.image))+'" alt="'+esc(x.brand+' '+x.name)+'" loading="lazy" decoding="async">':'<div class="brand-plate" aria-label="브랜드 표기"><img src="'+esc(imageURL('mark.svg'))+'" alt=""><strong>'+esc(x.brand)+'</strong></div>';
    const stock=showSoldOut?'<span class="sold-out-badge">품절</span>':'';
    return '<div class="artwork tone-'+(tone%4)+'">'+shot+stock+(x.country?'<span class="origin">'+icon('pin')+esc(x.country)+'</span>':'')+'</div>';
  }
  function tags(x,max) {
    return x.notes.length?'<div class="tags">'+x.notes.slice(0,max).map(n=>'<span class="tag"><i style="--dot:'+(families[n.family]?.color||'#877966')+'"></i>'+esc(n.ko)+'</span>').join('')+'</div>':'';
  }
  function card(x,i,total) {
    const meta=x.koName&&x.koName!==x.name?x.koName:(x.vitola||'');
    const pick=x.storePick===true?'<span class="store-pick-badge"><span aria-hidden="true">★</span>스토어 픽</span>':'';
    const soldOut=x.status==='품절';
    return '<article class="card'+(soldOut?' is-sold-out':'')+'" role="listitem" aria-posinset="'+(i+1)+'" aria-setsize="'+total+'"><a class="card-link" data-open="'+x.row+'" href="'+esc(routeURL(route,'detail',x.row))+'">'+pick+art(x,i,soldOut)+'<div class="card-info"><p class="brandline">'+esc(x.brand)+'</p><h3>'+esc(x.name)+'</h3>'+(meta?'<p class="ko-name">'+esc(meta)+'</p>':'')+tags(x,3)+'</div></a>'+itemActions(x)+'</article>';
  }
  const catalogScroll = window.createCatalogScroll($('#grid'),$('#load-more'),card);
  function options(sel,initial,arr) {
    const e=$(sel); e.replaceChildren(new Option(initial,''));
    for(const [val,label] of arr) e.add(new Option(label,val));
  }
  const distinct=key=>[...new Set(items.map(x=>x[key]).filter(Boolean))].sort(format.compare).map(s=>[s,s]);
  options('#brand','브랜드',distinct('brand'));
  options('#flavor','플레이버',Object.entries(families).filter(([k])=>items.some(i=>i.notes.some(n=>n.family===k))).map(([key,v])=>[key,v.ko]));
  function filterWidth(sel) {
    const el=$(sel);
    const label=el.selectedOptions[0]?.text||'';
    const measure=filterWidth.ctx||(filterWidth.ctx=document.createElement('canvas').getContext('2d'));
    measure.font=getComputedStyle(el).font;
    const style=getComputedStyle(el);
    el.style.width=Math.ceil(measure.measureText(label).width+parseFloat(style.paddingLeft)+parseFloat(style.paddingRight)+3)+'px';
  }
  function refit(){if(!$('#catalog-view').hidden)for(const id of ['brand','flavor'])filterWidth('#'+id);}
  function drawCards(options) {
    list=filtered(route);
    const isSaved=route.from==='saved';
    const emptySaved=isSaved && !visibleSavedCount();
    const hasFilters=Boolean(route.q||route.brand||route.flavor||route.note);
    $('#collection-heading').textContent=isSaved?'저장한 시가':hasFilters?'검색 결과':'시가 컬렉션';
    $('#total-count').textContent=String(list.length);
    $('#query-summary').textContent=(isSaved?'저장한 시가 ':'검색 결과 ')+list.length+'개 품목';
    $('#reset-all').classList.toggle('active',!hasFilters);
    $('#reset-all').textContent=hasFilters?'필터 초기화':isSaved?'저장 목록':'전체 시가';
    const noteLabel=route.note&&items.flatMap(i=>i.notes).find(n=>window.CigarWheel.noteKey(n)===route.note)?.ko;
    $('#note-constraint').hidden=!route.note;
    $('#note-constraint').innerHTML=route.note?'<button type="button" class="note-filter" data-clear-note>'+esc(noteLabel||'세부 노트')+icon('x')+'</button>':'';
    $('#clear-search').hidden=!route.q;$('.searchbox kbd').hidden=!!route.q;
    const emptyHTML = !items.length ? '<div class="empty"><strong>등록된 시가가 없습니다.</strong></div>' :
      !list.length ? '<div class="empty"><strong>'+(emptySaved?'저장한 시가가 없습니다.':'조건에 맞는 시가가 없습니다.')+'</strong><p>'+(emptySaved?'제품 카드의 북마크를 누르면 여기에 모입니다.':'검색어를 바꾸거나 필터를 초기화해 보세요.')+'</p><button type="button" class="outline-button" data-empty-action>'+(emptySaved?'라이브러리 보기':'필터 초기화')+'</button></div>' : '';
    catalogScroll.setItems(list,emptyHTML,options);
  }
  function resetFilters() {
    route={...route,q:'',brand:'',flavor:'',note:'',sort:''};
    history.replaceState(null,'',routeURL(route));showList();
  }
  function showList(options) {
    $('#catalog-view').hidden=false;$('#detail-view').hidden=true;$('#guide-view').hidden=true;
    const isSaved=route.from==='saved';
    $('.hero h1').textContent=isSaved?'저장한 시가':'시가 라이브러리';
    $('.hero p').textContent=isSaved?'이 기기에 저장한 시가를 다시 살펴보세요.':'브랜드 공식 자료와 시음 리뷰로 살펴보는 시가의 풍미와 블렌드.';
    $('.hero .eyebrow').innerHTML='<i></i> '+(isSaved?'SAVED CIGARS':'THE CIGAR LIBRARY');
    $('#search').value=route.q;
    for(const k of ['brand','flavor','sort']){const el=$('#'+k);el.value=route[k];el.dataset.active=String(Boolean(route[k]));}
    refit();drawCards(options);
  }
  const fact=(heading,value)=>'<dt>'+heading+'</dt><dd'+(!value?' class="unknown"':'')+'>'+esc(value||'미확인')+'</dd>';
  const layers=[['wrapper','래퍼','겉을 감싸는 잎'],['binder','바인더','속잎을 모아 감싸는 잎'],['filler','필러','안을 채우는 잎']];
  const phases=[['foot','풋','초반'],['body','바디','중반'],['head','헤드','후반']];
  function leafPanel(item) {
    return '<div class="leaf-layers">'+layers.map(([key,title,ko])=>{
      const fields = window.BaroLeafInfo.fields(item, key);
      return '<section class="leaf-layer"><h3>'+title+' <small>'+ko+'</small></h3><dl>'+
        fields.map(([label,value])=>'<dt>'+label+'</dt><dd>'+esc(value)+'</dd>').join('')+
        '</dl></section>';
    }).join('')+'</div>';
  }
  function stagePanel(item) {
    if (!item.stages?.length) return '';
    const hasReviews = item.stages.some(stage => stage.sourceKind);
    const rows = phases.map(([key,ko,span]) => {
      const stage = item.stages.find(s => s.phase===key && s.notes?.length);
      const label = '<span class="stage-label"><b>'+span+'</b><small>'+ko+'</small></span>';
      if (!stage) return '';
      const kind = stage.sourceKind === 'review' ? ((stage.publications?.length || 0) > 1 ? '종합' : '리뷰') :
        stage.sourceKind === 'distributor' ? '유통사' : '제조사';
      const credit = hasReviews ? '<small class="stage-credit">'+kind+'</small>' : '';
      return '<button class="stage-row" type="button" data-stage="'+key+'" aria-pressed="false">'+label+
        '<span class="stage-notes">'+esc(stage.summary || stage.notes.map(n=>n.ko).join(' · '))+'</span>'+credit+'</button>';
    }).join('');
    const scope = item.stageScope ? '<p class="scope-note">'+esc(item.stageScope)+'</p>' : '';
    return '<div class="stage-list" aria-label="구간별 노트"><div class="stage-heading"><h3>구간별 노트</h3>'+
      '<button type="button" data-stage="all" aria-pressed="true">전체</button></div>'+rows+scope+'</div>';
  }
  function flavorReferences(item) {
    const refs = item.flavorReferences || [];
    if (!refs.length) return '';
    const outlets = new Map();
    for (const ref of refs) {
      if (!outlets.has(ref.label)) outlets.set(ref.label, new Set());
      outlets.get(ref.label).add(ref.url);
    }
    const links = [...outlets].map(([label,urls]) => {
      const articles = [...urls].map((url,index) =>
        '<a href="'+esc(url)+'" target="_blank" rel="noopener noreferrer" aria-label="'+esc(label)+' 향미 원문 '+(index+1)+'">'+
        (urls.size===1 ? esc(label) : String(index+1))+'</a>'
      );
      return urls.size===1 ? articles[0] : '<span class="reference-group">'+esc(label)+' '+articles.join(' · ')+'</span>';
    });
    return '<p class="flavor-references"><b>향미 참고</b>'+links.join('<i aria-hidden="true">·</i>')+'</p>';
  }
  function showPhase(item, key) {
    const stage = item.stages?.find(s => s.phase === key);
    const notes = stage?.notes || item.notes;
    document.querySelectorAll('[data-stage]').forEach(button => {
      button.setAttribute('aria-pressed', String(button.dataset.stage === key));
    });
    const scopeText = $('#official-flavor-scope');
    if (scopeText) scopeText.hidden = stage?.sourceKind === 'review';
    const noteList = $('#visible-notes');
    noteList.dataset.phase = key;
    const heading = !stage && !item.stages.length ? '<p class="note-kind">전체 향미</p>' : '';
    noteList.innerHTML = heading + tags({notes},notes.length);
    if ($('#wheel-disclosure').open) {
      window.CigarWheel.render($('#product-wheel'), {items, item: {...item, notes}});
    }
  }
  function flavorPanel(item) {
    const scope = item.notesScope ? '<p class="scope-note" id="official-flavor-scope">'+esc(item.notesScope)+'</p>' : '';
    let content;
    if (item.notes.length) {
      content = stagePanel(item) + (item.overallSummary ? '<p class="overall-description">'+esc(item.overallSummary)+'</p>' : '') +
        '<div id="visible-notes" aria-live="polite"></div>' + scope +
        '<details id="wheel-disclosure"><summary>'+icon('wheel')+
        '<span>플레이버 휠 <span class="when-closed">펼치기</span><span class="when-open">접기</span></span>'+
        icon('down')+'</summary><div id="product-wheel"></div></details>';
    } else if (item.flavoringNotes?.length) {
      content = '<p class="note-kind">가향 정보</p>'+tags({notes:item.flavoringNotes},item.flavoringNotes.length)+
        '<p class="scope-note">'+esc(item.flavoringScope)+'</p>';
    } else {
      content = '<p class="source-note">'+esc(item.tastingStatusNote || '확인된 플레이버 노트가 없습니다.')+'</p>';
    }
    return '<section class="detail-panel" id="tasting-section"><h2>플레이버 노트</h2>'+content+flavorReferences(item)+'</section>';
  }
  function imageCredit(item) {
    const ref = item.imageReference;
    if (!ref?.licenseUrl || !ref.author || !/^https?:\/\//i.test(ref.licenseUrl) || !/^https?:\/\//i.test(ref.url || '')) return '';
    return '<p class="photo-credit">사진 · <a target="_blank" rel="noopener noreferrer" href="'+esc(ref.url)+'">'+esc(ref.author)+'</a> · '+
      '<a target="_blank" rel="noopener noreferrer" href="'+esc(ref.licenseUrl)+'">'+esc(ref.license)+'</a> · '+esc(ref.changes || '')+'</p>';
  }
  const reviewInitials = {'Cigar Aficionado':'CA', 'halfwheel':'HW', 'Blind Man’s Puff':'BMP'};
  function reviewBadges(item) {
    const scores = reviews.get(item.row) || [];
    if (!scores.length) return '';
    return '<div class="score-badges" role="group" aria-label="리뷰 점수 · 100점 만점">'+scores.map(review => {
      const publisher = esc(review.publisher);
      const score = esc(review.score);
      const shortName = esc(reviewInitials[review.publisher] || review.publisher);
      return '<details class="review-badge" name="product-score"><summary aria-label="'+publisher+' '+score+'점, 100점 만점">'+
        '<span class="badge-publisher">'+shortName+'</span><b class="badge-score">'+score+'</b></summary>'+
        '<span class="badge-caption">'+publisher+' · '+score+'/100</span></details>';
    }).join('')+'</div>';
  }
  function specifications(item) {
    const facts = [
      ['제조국',item.country], ['회사',item.company], ['비톨라 · 규격',item.vitola],
      ['길이',item.lengthLabel], ['링 게이지',item.ring], ['강도',item.strengthLabel]
    ];
    return '<section class="detail-panel" id="spec-section"><h2>제조 정보와 규격</h2><dl class="facts">'+
      facts.map(([label,value]) => fact(label,value)).join('')+'</dl></section>';
  }
  function showDetail(step = 0) {
    const x=byRow.get(route.row);
    if(!x){history.replaceState(null,'',routeURL(route,route.from));paint();return;}
    catalogScroll.suspend();
    $('#catalog-view').hidden=true;$('#guide-view').hidden=true;$('#detail-view').hidden=false;
    list=filtered(route);
    const browseAll=route.from==='library'&&(list.length<2||!list.some(i=>i.row===x.row));
    if(browseAll)list=filtered({from:'library',q:'',sort:route.sort});
    if(!list.some(i=>i.row===x.row))list=[x,...list];
    const index=list.findIndex(i=>i.row===x.row);
    const count=(index+1)+' / '+list.length;
    const btn=(dir,label,caption=false)=>'<button data-step="'+dir+'" type="button" aria-label="'+label+' 시가" '+(list.length<2?'disabled':'')+'>'+(dir<0?icon('prev'):'')+(caption?label:'')+(dir>0?icon('next'):'')+'</button>';
    const scope=[x.verificationNote,x.scopeNote?.includes('접속 지역')?null:x.scopeNote,!x.notes.length&&!x.flavoringNotes?.length&&!x.tastingStatusNote&&x.notesScope].filter(Boolean);
    const scopes=[...new Set(scope)].map(esc).join(' ');
    
    const overview=art(x,index);
    const soldOut=x.status==='품절';
    const stock=soldOut?' <span class="sold-out-badge" id="detail-stock-status">품절</span>':'';
    $('#detail-view').innerHTML='<div class="detail-bar"><a class="back" data-back href="'+esc(routeURL(route,route.from))+'">'+icon('prev')+'목록으로</a><div class="pager"><span>'+(browseAll?'전체 시가 · ':'')+count+'</span><div>'+btn(-1,'이전')+btn(1,'다음')+'</div></div></div>'+
      '<article'+(step ? ' data-step-direction="'+(step>0?'next':'previous')+'"' : '')+'><div class="detail-top"><div class="detail-art">'+overview+itemActions(x)+'</div><div class="detail-intro"><div class="intro-topline"><p class="brandline">'+esc(x.brand)+stock+'</p>'+reviewBadges(x)+'</div><h1 tabindex="-1"'+(soldOut?' aria-describedby="detail-stock-status"':'')+'>'+esc(x.name)+'</h1>'+(x.koName&&x.koName!==x.name?'<p class="ko-name">'+esc(x.koName)+'</p>':'')+'</div></div>'+
      '<div class="detail-jumps" role="group" aria-label="상세 정보 바로가기">'+
      '<button type="button" data-jump="spec">'+icon('size')+'제조·규격</button>'+
      '<button type="button" data-jump="leaf">'+icon('band')+'담뱃잎 구성</button>'+
      '<button type="button" data-jump="tasting">'+icon('wheel')+'플레이버 노트</button></div>'+
      '<div class="detail-sections">'+specifications(x)+
      '<section class="detail-panel" id="leaf-section"><h2>담뱃잎 구성</h2>'+leafPanel(x)+
      (x.blendScope?'<p class="scope-note">'+esc(x.blendScope)+'</p>':'')+'</section>'+flavorPanel(x)+'</div>'+
      (scopes?'<aside class="inventory-note"><p class="scope-note">'+scopes+'</p></aside>':'')+imageCredit(x)+'</article>'+
      '<div class="touch-pager" role="group" aria-label="시가 이동"><div class="wrap">'+btn(-1,'이전',true)+'<span>'+(browseAll?'전체 시가 ':'')+'<b>'+count+'</b></span>'+btn(1,'다음',true)+'</div></div>';
    if (x.notes.length) {
      showPhase(x,'all');
      const disclosure = $('#wheel-disclosure');
      disclosure.addEventListener('toggle', () => {
        if (disclosure.open && disclosure.isConnected) showPhase(x,$('#visible-notes').dataset.phase);
      });
    }
    document.title=x.name+' · '+x.brand+' | BARO CIGAR LIST';
  }
  function switchItem(dir) {
    if(route.page!=='detail'||list.length<2)return;
    const index=list.findIndex(x=>x.row===route.row);
    const row=list[(index+dir+list.length)%list.length].row;
    history.replaceState(null,'',routeURL(route,'detail',row));
    route=parseRoute();showDetail(dir);window.scrollTo(0,0);
    $('.detail-intro h1')?.focus({preventScroll:true});
  }
  function paint() {
    if ($('#comparison-dialog').open) $('#comparison-dialog').close();
    const previous=route;route=parseRoute();
    syncComparison();
    const active=route.page==='detail'?route.from:route.page;
    for(const section of ['library','wheel','saved']){const e=$('#nav-'+section);if(section===active)e.setAttribute('aria-current','page');else e.removeAttribute('aria-current');}
    document.body.classList.toggle('on-detail',route.page==='detail');updateSavedCount();document.title='BARO CIGAR LIST · 시가 라이브러리';
    if(route.page==='detail'){showDetail();window.scrollTo(0,0);return;}
    if(route.page==='wheel'){
      catalogScroll.suspend();
      $('#catalog-view').hidden=true;$('#detail-view').hidden=true;$('#guide-view').hidden=false;
      window.CigarWheel.render($('#guide-wheel'),{items,onFamilySearch:flavor=>{location.hash=routeURL({flavor},'library');},onNoteSearch:note=>{location.hash=routeURL({note},'library');}});
      window.scrollTo(0,0);return;
    }
    const canRestore=previous.page==='detail'&&routeURL(route)===priorListURL;
    if (!canRestore) {
      listScroll = 0;
      window.scrollTo(0,0);
    }
    showList({preserve:canRestore, anchor:canRestore?listAnchor:null, fallbackY:listScroll});
    fromList=false;
  }
  function changeList(k,value){
    route[k]=value;history.replaceState(null,'',routeURL(route));
    if(k!=='q'&&k!=='note'){const el=$('#'+k);el.dataset.active=String(!!value);refit();}
    drawCards();
  }
  $('#search').addEventListener('input',event=>changeList('q',event.target.value));
  $('#search-form').addEventListener('submit',event=>{event.preventDefault();$('#search').blur();$('.collection-head').scrollIntoView({block:'start'});});
  $('#clear-search').addEventListener('click',()=>{$('#search').value='';changeList('q','');$('#search').focus();});
  for(const k of ['brand','flavor','sort'])$('#'+k).addEventListener('change',e=>changeList(k,e.target.value));
  $('#reset-all').addEventListener('click',resetFilters);
  document.addEventListener('click',event=>{
    const openBadge = $('.review-badge[open]');
    if (openBadge && !event.target.closest('.review-badge')) openBadge.open = false;
    const el=event.target.closest('button,a');if(!el)return;
    if (el.hasAttribute('data-compare-toggle')) {
      toggleComparison(Number(el.dataset.compareToggle));
    } else if (el.hasAttribute('data-compare-remove')) {
      toggleComparison(Number(el.dataset.compareRemove),true);
    } else if (el.id==='open-comparison' && compareRows.length===compareLimit) {
      window.BaroCompareView.open($('#comparison-dialog'),compareRows.map(row=>byRow.get(row)),{reviews,imageURL});
    } else if(el.hasAttribute('data-save')){
      const row=+el.dataset.save;if(saved.has(row))saved.delete(row);else saved.add(row);
      try{localStorage.setItem(favoritesKey,JSON.stringify([...saved]));}catch{}
      updateSavedCount();
      for (const button of document.querySelectorAll('[data-save="'+row+'"]')) {
        button.setAttribute('aria-pressed',String(saved.has(row)));
      }
      if (route.page==='saved') {
        const index = list.findIndex(item => item.row === row);
        const neighbor = list[index + 1] || list[index - 1];
        const anchor = neighbor && {id:neighbor.row,top:el.closest('.card').getBoundingClientRect().top};
        drawCards({preserve:true,anchor});
        if (!neighbor) $('#grid [data-empty-action]')?.focus({preventScroll:true});
      }
    }else if(el.hasAttribute('data-jump')){const section=document.getElementById(el.dataset.jump+'-section');section?.scrollIntoView({block:'start'});}
    else if(el.hasAttribute('data-stage'))showPhase(byRow.get(route.row),el.dataset.stage);
    else if(el.hasAttribute('data-clear-note'))changeList('note','');
    else if(el.hasAttribute('data-step'))switchItem(+el.dataset.step);
    else if(el.hasAttribute('data-open')){
      priorListURL=routeURL(route);listScroll=scrollY;
      listAnchor={id:Number(el.dataset.open),index:list.findIndex(item=>item.row===Number(el.dataset.open)),top:el.getBoundingClientRect().top};
      fromList=true;
    }
    else if(el.hasAttribute('data-back')&&fromList){event.preventDefault();history.back();}
    else if(el.hasAttribute('data-empty-action')){if(route.from==='saved'&&!visibleSavedCount())location.hash='library';else resetFilters();}
    else if(el.classList.contains('skip')){event.preventDefault();$('#main').focus();}
  });
  document.addEventListener('keydown',e=>{
    if (e.key === 'Escape') {
      const badge = $('.review-badge[open]');
      if (badge) { badge.open = false; badge.querySelector('summary').focus(); }
    }
    if(document.querySelector('dialog[open]')||e.altKey||e.ctrlKey||e.metaKey||e.target.closest('select,input,textarea')||e.target.isContentEditable)return;
    if(route.page==='detail'&&['ArrowRight','ArrowLeft'].includes(e.key)){e.preventDefault();switchItem(e.key==='ArrowRight'?1:-1);}
    else if(e.key==='/'&&(route.page==='library'||route.page==='saved')){e.preventDefault();$('#search').focus();}
  });
  if ('ResizeObserver' in window) {
    const tray = $('#compare-tray');
    new ResizeObserver(() => {
      if (!tray.hidden) document.body.style.setProperty('--compare-tray-height',tray.offsetHeight+'px');
    }).observe(tray);
  }
  if('scrollRestoration'in history)history.scrollRestoration='manual';
  window.addEventListener('hashchange',paint);window.addEventListener('pageshow',refit);window.addEventListener('resize',refit);
  $('#catalog-loading').hidden = true;
  paint();
  document.fonts?.ready.then(refit);
})();
