(() => {
  'use strict';

  const families = {
    wood: {ko:'나무', en:'Wood', color:'#657242'}, herb: {ko:'허브', en:'Herb', color:'#647c51'},
    floral: {ko:'꽃', en:'Floral', color:'#9c8090'}, fruit: {ko:'과일', en:'Fruit', color:'#aa6554'},
    nut: {ko:'견과', en:'Nut', color:'#ae873e'}, spice: {ko:'향신료', en:'Spice', color:'#965126'},
    sweet: {ko:'단맛', en:'Sweet', color:'#a13e4a'}, roast: {ko:'로스팅', en:'Roasted', color:'#945059'},
    grain: {ko:'곡물', en:'Grain', color:'#b06e49'}, cream: {ko:'크림', en:'Cream', color:'#ba8949'},
    leather: {ko:'가죽', en:'Leather', color:'#8a694e'}, earth: {ko:'흙', en:'Earth', color:'#72695c'},
    other: {ko:'기타', en:'Other', color:'#796887'}
  };
  const groups = [
    {id:'savory', name:'크림·가죽', en:'Cream & leather', color:'#B4782B', members:['cream','leather']},
    {id:'bakery', name:'단맛·곡물·로스팅', en:'Sweet, grain & roasted', color:'#A54046', members:['sweet','roast','grain']},
    {id:'spices', name:'향신료', en:'Spices', color:'#84462D', members:['spice']},
    {id:'nuts', name:'견과', en:'Nuts', color:'#A27C3A', members:['nut']},
    {id:'plants', name:'나무·식물', en:'Wood & plants', color:'#647044', members:['wood','herb','floral']},
    {id:'fruits', name:'과일', en:'Fruit', color:'#A46057', members:['fruit']},
    {id:'earthy', name:'흙·미네랄', en:'Earth', color:'#6A6657', members:['earth']},
    {id:'other', name:'기타', en:'Other', color:'#796683', members:['other']}
  ];
  const groupByFamily = new Map(groups.flatMap(g => g.members.map(k => [k, g.id])));
  const canonical = new Map();
  function alias(key, ko, synonyms = []) {
    for (const word of [key,...synonyms]) canonical.set(word, {key, ko});
  }
  alias('cedar','삼나무',['cedar wood','cedarwood']);
  alias('oak','오크',['oak wood','oakwood']);
  alias('earth','흙',['earthy']);
  alias('nuts','견과류',['nut','nutty']);
  alias('spice','향신료',['spices','spicy']);
  alias('herb','허브',['herbs','herbal']);
  alias('floral','꽃',['flowers','flower']);
  alias('roasted nuts','구운 견과류',['toasted nuts']);
  alias('roasted almond','구운 아몬드',['roasted almonds','toasted almond','toasted almonds']);
  alias('roasted coffee','볶은 커피',['roast coffee']);
  alias('cinnamon','계피');
  alias('citrus zest','감귤 껍질');
  alias('cream','크림',['creaminess','creamy']);
  alias('licorice','감초',['liquorice']);
  alias('baking spices','베이킹 스파이스',['baking spice']);
  alias('toasted bread','토스트',['toast']);
  alias('toasted','구운 향',['toasty']);
  alias('natural sweetness','은은한 단맛',['subtle sweetness']);
  const specialGroup = {
    'floral':'plants','licorice':'spices','chocolate':'bakery','dark chocolate':'bakery',
    'white chocolate':'bakery','milk chocolate':'bakery'
  };
  const normalize = value => String(value || '').trim().toLowerCase().replace(/[‐‑–—-]/g,' ').replace(/\s+/g,' ');
  function noteKey(note) {
    const key = normalize(note?.en || note?.ko);
    return canonical.get(key)?.key || key;
  }
  function readNotes(items) {
    const map = new Map();
    for (const item of items) {
      for (const note of item?.notes || []) {
        const key = noteKey(note);
        if (!key) continue;
        if (!map.has(key)) {
          const aliasEntry = canonical.get(normalize(note.en || note.ko));
          map.set(key, {
            key, ko:aliasEntry?.ko || note.ko || note.en, en:note.en || '', family:note.family,
            group:specialGroup[key] || groupByFamily.get(note.family) || 'other', items:new Set()
          });
        }
        map.get(key).items.add(item.row ?? item.id ?? item);
      }
    }
    return map;
  }
  const dimension = 800;
  const center = dimension / 2;
  let sequence = 0;
  const NS = 'http://www.w3.org/2000/svg';
  function node(tag, cls, text) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text !== undefined) e.textContent = text;
    return e;
  }
  function svg(tag, attrs, text) {
    const e = document.createElementNS(NS,tag);
    for (const [k,v] of Object.entries(attrs || {})) e.setAttribute(k,String(v));
    if (text !== undefined) e.textContent = text;
    return e;
  }
  function button(label, cls, click) {
    const b = node('button',cls,label);
    b.type = 'button';
    b.addEventListener('click',click);
    return b;
  }
  function dot(color) {
    const d = node('i','cw-swatch');
    d.style.background = color; d.setAttribute('aria-hidden','true'); return d;
  }
  function point(r, a) {
    const angle = (a-90)*Math.PI/180;
    return [center+r*Math.cos(angle),center+r*Math.sin(angle)];
  }
  function wedge(a,b,inner,outer) {
    const large = b-a > 180 ? 1 : 0;
    return 'M '+point(outer,a)+' A '+outer+' '+outer+' 0 '+large+' 1 '+point(outer,b)+' L '+point(inner,b)+' A '+inner+' '+inner+' 0 '+large+' 0 '+point(inner,a)+' Z';
  }
  function arc(r, a, b, reverse) {
    return 'M '+point(r,reverse?b:a)+' A '+r+' '+r+' 0 '+(b-a>180?1:0)+' '+(reverse?0:1)+' '+point(r,reverse?a:b);
  }
  function rgb(hex) { return [1,3,5].map(i => parseInt(hex.slice(i,i+2),16)); }
  function mix(hex, target, amount) {
    const dest=rgb(target);
    return '#'+rgb(hex).map((n,i)=>Math.round(n+(dest[i]-n)*amount).toString(16).padStart(2,'0')).join('');
  }
  function ink(hex) {
    const [r,g,b]=rgb(hex).map(v=>v/255).map(v=>v<=0.04045?v/12.92:((v+.055)/1.055)**2.4);
    return .2126*r+.7152*g+.0722*b>.184?'#241C14':'#FFFFFF';
  }
  function scale(data) {
    const sections = groups.map(group => ({
      ...group, leaves:[...data.values()].filter(n=>n.group===group.id).sort((a,b)=>a.ko.localeCompare(b.ko,'ko'))
    })).filter(s=>s.leaves.length);
    // Reserve space for the category label even on branches with few individual notes.
    const total = sections.reduce((sum,s)=>sum+Math.max(5,s.leaves.length),0);
    let start = 0;
    for(const section of sections) {
      if(section.id==='other' && section.leaves.every(n=>['rye','rum','wine','whisky','whiskey'].includes(n.key))) section.name='주류';
      section.start=start;
      section.span=359.9999*Math.max(5,section.leaves.length)/total;
      section.end=section.start+section.span;
      start=section.end;
    }
    return sections;
  }
  function draw(sections,{product,active,selectedNote,selectedGroup,onNote,onGroup,onOpen}) {
    const wheel=svg('svg',{class:'cw-wheel cw-detailed-wheel',viewBox:'0 0 800 800',focusable:'false','aria-hidden':'true'});
    const defs=svg('defs');wheel.append(defs);
    const scope='cw-arc-'+(++sequence)+'-';
    wheel.append(svg('circle',{cx:center,cy:center,r:394,fill:'#F5EFE4',stroke:'#8F8172','stroke-width':'1.5'}));
    for (const g of sections) {
      const inside = g.leaves.some(v=>active.has(v.key));
      const gf = product && !inside?mix(g.color,'#E9E4D9',.85):g.color;
      const ring = svg('g',{class:inside || !product?'cw-actionable':''});
      ring.append(svg('path',{d:wedge(g.start,g.end,131,213),fill:gf,stroke:'#fffaf2','stroke-width':2}));
      if (inside || !product) ring.addEventListener('click',()=>onGroup(g.id));
      const angle=(g.start+g.end)/2, reverse=angle>90&&angle<270;
      const labelRadius=reverse?170:174;
      defs.append(svg('path',{id:scope+g.id,d:arc(labelRadius,g.start,g.end,reverse)}));
      const label=svg('text',{class:'cw-ring-label',fill:ink(gf),'text-anchor':'middle'});
      const textPath=svg('textPath',{href:'#'+scope+g.id,startOffset:'50%'},g.name);
      const arcLength=labelRadius*Math.PI*g.span/180;
      label.setAttribute('font-size',String(Math.min(24,Math.max(12,(arcLength-8)/(g.name.length*.93)))));
      label.append(textPath);ring.append(label);
      if (!product && selectedGroup===g.id) ring.append(svg('path',{d:arc(201,g.start+1.5,g.end-1.5,false),fill:'none',stroke:'#fff6e2','stroke-width':2,'pointer-events':'none'}));
      wheel.append(ring);
      const step=g.span/g.leaves.length;
      g.leaves.forEach((leaf,i)=>{
        const a=g.start+i*step, b=a+step, middle=(a+b)/2;
        const isActive=!product||active.has(leaf.key);
        const chosen=leaf.key===selectedNote;
        const tint=[.14,.27,.08,.2,.34,.04][i%6];
        let fill=mix(g.color,'#F4E6C8',tint);
        if(product&&!isActive)fill=mix(fill,'#F0ECE4',.91);
        if(chosen)fill=mix(g.color,'#22170F',.24);
        const shape=svg('g',{class:'cw-leaf'+(isActive?' cw-actionable':'')+(chosen?' is-selected':''),'data-note':leaf.key});
        shape.append(svg('title',{},leaf.ko));
        shape.append(svg('path',{d:wedge(a,b,214,390),fill,stroke:chosen?'#32231A':'#FFFBF1','stroke-width':chosen?2.6:1.25}));
        const left=middle>180;
        const [x,y]=point(300,middle);
        const radial=svg('text',{x,y,transform:'rotate('+(left?middle+90:middle-90)+' '+x+' '+y+')','text-anchor':'middle','dominant-baseline':'central',fill:isActive?ink(fill):'#827B70',class:'cw-leaf-label','font-size':Math.min(18,Math.max(6,264*step*Math.PI/180*.9),154/Math.max(leaf.ko.length,1)), 'font-weight':chosen||product&&isActive?750:550},leaf.ko);
        shape.append(radial);
        if(isActive)shape.addEventListener('click',()=>onNote(leaf.key));
        wheel.append(shape);
      });
    }
    const hub=svg('g',{class:'cw-hub cw-actionable'});
    hub.append(svg('circle',{cx:center,cy:center,r:128,fill:'#F5EBDC',stroke:'#584536','stroke-width':2}));
    hub.append(svg('circle',{cx:center,cy:center,r:115,fill:'none',stroke:'#AA8C63','stroke-width':1.2}));
    hub.append(svg('circle',{cx:center,cy:center,r:89,fill:'#3A2A20'}));
    hub.append(svg('circle',{cx:center,cy:center,r:83,fill:'none',stroke:'#AE906A','stroke-width':1.1}));
    const hubTop=scope+'top';
    defs.append(svg('path',{id:hubTop,d:arc(100,-83,83,false)}));
    const arcText=svg('text',{'text-anchor':'middle',class:'cw-hub-arc'});
    arcText.append(svg('textPath',{href:'#'+hubTop,startOffset:'50%'},'CIGAR FLAVOR WHEEL'));
    hub.append(arcText);
    hub.append(svg('text',{x:center,y:center+9,'text-anchor':'middle',class:'cw-hub-name'},'BARO'));
    hub.append(svg('text',{x:center,y:center+38,'text-anchor':'middle',class:'cw-hub-small'},'플레이버 휠'));
    hub.addEventListener('click',onOpen);wheel.append(hub);
    return wheel;
  }

  function render(container,{items=[],item,onFamilySearch,onNoteSearch}={}) {
    const compact=Boolean(item);
    const inventory=items.length?items:(window.catalogData || []);
    const stock=readNotes(inventory);
    const personal=compact?readNotes([item]):new Map();
    const all=new Map(stock);
    for(const [key,note] of personal)if(!all.has(key))all.set(key,note);
    const sections=scale(all);
    const root=node('div','cw-root cw-v2 '+(compact?'cw-compact':'cw-guide'));
    container.replaceChildren(root);
    if(!all.size || (compact && !personal.size)) {
      root.append(node('p','cw-empty','등록된 플레이버 노트가 없습니다.'));
      return;
    }
    const layout=node('div','cw-atlas-layout');
    const figure=node('div','cw-figure');
    const chart=node('div','cw-chart');
    const expand=button('휠 크게 보기','cw-expand',openDialog);
    figure.append(chart,expand);
    const info=node('div','cw-info');
    layout.append(figure,info);root.append(layout);
    const initial=compact?[...personal.values()][0]:all.get('cedar')||[...all.values()][0];
    let selectedGroup=initial.group;
    let selectedNote=compact?null:initial.key;
    let dialog=null,dialogChart=null,dialogStatus=null;
    let groupControls,leafControls,result;
    if (compact) {
      const list=node('dl','cw-detail-notes');
      const productGroups=sections.filter(g=>g.leaves.some(n=>personal.has(n.key)));
      for(const g of productGroups){
        const row=node('div','cw-detail-group');
        const term=node('dt','cw-detail-term');term.append(dot(g.color),g.name);
        const dd=node('dd','cw-active-notes');
        for(const leaf of g.leaves.filter(n=>personal.has(n.key))){
          const b=button(leaf.ko,'cw-note-button',()=>selectNote(leaf.key));
          b.dataset.key=leaf.key;dd.append(b);
        }
        row.append(term,dd);list.append(row);
      }
      info.append(list);
    } else {
      const groupLabel=node('h3','cw-panel-label','풍미 계열');
      groupControls=node('div','cw-family-choices');
      groupControls.setAttribute('role','group');groupControls.setAttribute('aria-label','풍미 계열');
      for(const g of sections){
        const b=button('','cw-choice',()=>selectGroup(g.id));
        b.dataset.group=g.id;b.append(dot(g.color),g.name);groupControls.append(b);
      }
      const leafLabel=node('h3','cw-panel-label cw-leaf-heading','세부 노트');
      leafControls=node('div','cw-leaf-choices');
      leafControls.setAttribute('role','group');leafControls.setAttribute('aria-label','세부 노트');
      result=node('div','cw-result');result.setAttribute('aria-live','polite');
      info.append(groupLabel,groupControls,leafLabel,leafControls,result);
    }

    function chooseControls(group) {
      if(!leafControls)return;
      const current=leafControls.dataset.group;
      if(current!==group.id){
        leafControls.dataset.group=group.id;
        leafControls.replaceChildren();
        for(const n of group.leaves) {
          const b=button(n.ko,'cw-note-button',()=>selectNote(n.key));b.dataset.key=n.key;leafControls.append(b);
        }
      }
      for(const b of groupControls.children)b.setAttribute('aria-pressed',String(b.dataset.group===group.id));
    }
    function selectNote(key) {
      if(!all.has(key)||(compact&&!personal.has(key)))return;
      selectedNote=key;selectedGroup=all.get(key).group;update();
    }
    function selectGroup(key) {
      const g=sections.find(s=>s.id===key);
      const next=g?.leaves.find(n=>!compact||personal.has(n.key));
      if(next)selectNote(next.key);
    }
    function drawing() {
      // Keep the overview legible as review notes expand the catalog's vocabulary.
      // All notes for the selected guide family, and every note of the selected cigar, remain visible.
      let visible = sections;
      if (all.size > 135) {
        const chartNotes = new Map();
        for (const group of sections) {
          const ranked = [...group.leaves].sort((a,b) => b.items.size - a.items.size);
          for (const [index,leaf] of ranked.entries()) {
            if (index < 9 || personal.has(leaf.key) || (!compact && selectedGroup === group.id)) {
              chartNotes.set(leaf.key,leaf);
            }
          }
        }
        visible = scale(chartNotes);
      }
      return draw(visible,{product:compact,active:personal,selectedGroup,selectedNote,onNote:selectNote,onGroup:selectGroup,onOpen:openDialog});
    }
    function action(leaf) {
      if (onNoteSearch) {
        return button('이 노트의 시가 '+leaf.items.size+'종 보기','cw-find',()=>{
          if(dialog?.open)dialog.close();
          onNoteSearch(leaf.key,leaf.ko);
        });
      }
      if(onFamilySearch && families[leaf.family])return button(families[leaf.family].ko+' 계열 시가 보기','cw-find',()=>{
        if(dialog?.open)dialog.close();onFamilySearch(leaf.family);
      });
      return null;
    }
    function update() {
      chart.replaceChildren(drawing());
      const leaf=all.get(selectedNote);
      const g=sections.find(s=>s.id===selectedGroup);
      if(!compact){
        chooseControls(g);
        const title=node('h4','cw-selection-title',leaf.ko);
        if(leaf.en)title.append(node('span','cw-selection-en',leaf.en));
        result.replaceChildren(title);
        const cta=action(leaf);if(cta)result.append(cta);
      }
      for(const b of info.querySelectorAll('button[data-key]')) b.setAttribute('aria-pressed',String(b.dataset.key===selectedNote));
      if(dialog?.open){
        dialogChart.replaceChildren(drawing());
        dialogStatus.replaceChildren();
        const label=leaf?leaf.ko+' · '+g.name:'색이 표시된 항목은 이 시가의 플레이버 노트입니다.';
        dialogStatus.append(node('span','cw-dialog-description',label));
        if(!compact&&leaf){const cta=action(leaf);if(cta)dialogStatus.append(cta);}
      }
    }
    function openDialog() {
      if(dialog?.open)return;
      dialog=node('dialog','cw-dialog');
      dialog.setAttribute('aria-label','플레이버 휠 확대 보기');
      const top=node('div','cw-dialog-top');
      top.append(node('h2','cw-dialog-title','플레이버 휠'));
      const close=button('닫기','cw-close',()=>dialog.close());
      top.append(close);
      const pane=node('div','cw-zoom-pane');
      pane.tabIndex=0;pane.setAttribute('role','region');pane.setAttribute('aria-label','플레이버 휠 확대 영역');
      dialogChart=node('div','cw-zoom-chart');pane.append(dialogChart);
      const toolbar=node('div','cw-toolbar');
      const zoomGroup=node('div','cw-zoom-choices');zoomGroup.setAttribute('role','group');zoomGroup.setAttribute('aria-label','휠 배율');
      const zoomControls=[];
      function zoomTo(value){
        const oldX=(pane.scrollLeft+pane.clientWidth/2)/Math.max(pane.scrollWidth,1);
        const oldY=(pane.scrollTop+pane.clientHeight/2)/Math.max(pane.scrollHeight,1);
        const fit=Math.max(180,Math.min(pane.clientWidth-12,pane.clientHeight-12));
        dialogChart.style.width=Math.round(fit*value)+'px';
        for(const z of zoomControls)z.el.setAttribute('aria-pressed',String(z.value===value));
        pane.scrollLeft=oldX*pane.scrollWidth-pane.clientWidth/2;
        pane.scrollTop=oldY*pane.scrollHeight-pane.clientHeight/2;
      }
      for(const value of [1,2,3]){
        const b=button(value===1?'전체':value+'배','cw-zoom-button',()=>zoomTo(value));
        zoomControls.push({el:b,value});zoomGroup.append(b);
      }
      toolbar.append(node('span','cw-zoom-label','확대'),zoomGroup);
      dialogStatus=node('div','cw-dialog-status');
      dialogStatus.setAttribute('aria-live','polite');
      dialog.append(top,toolbar,pane,dialogStatus);
      // Keep dialog gestures and arrow keys local when the detail viewer enables swipe navigation.
      for(const type of ['touchstart','touchmove','touchend','keydown'])dialog.addEventListener(type,e=>e.stopPropagation());
      dialog.addEventListener('click',e=>{if(e.target===dialog)dialog.close();});
      const thisDialog=dialog;
      function closeOnNavigation(){if(thisDialog.open)thisDialog.close();}
      window.addEventListener('hashchange',closeOnNavigation);
      dialog.addEventListener('close',()=>{
        window.removeEventListener('hashchange',closeOnNavigation);
        thisDialog.remove();dialog=null;dialogChart=null;dialogStatus=null;
        if(expand.isConnected)expand.focus({preventScroll:true});
      },{once:true});
      document.body.append(dialog);dialog.showModal();update();
      zoomTo(pane.clientWidth<550?2:1);
      close.focus({preventScroll:true});
    }
    update();
  }

  window.CigarWheel={families,noteKey,render};
})();
