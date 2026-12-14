/* =========================================================
   Pipeline Lab — a small, transparent teaching pipeline.
   Dictionaries come from data/lab.json (edit them there).
   ========================================================= */
(function(){
  'use strict';
  let L = null; // lab data

  /* ---------- Porter stemmer (M. F. Porter, 1980; steps 1a–5) ---------- */
  function isCons(w,i){const c=w[i];if('aeiou'.includes(c))return false;if(c==='y')return i===0?true:!isCons(w,i-1);return true;}
  function measure(s){let m=0,i=0;const n=s.length;while(i<n&&isCons(s,i))i++;while(i<n){while(i<n&&!isCons(s,i))i++;if(i>=n)break;m++;while(i<n&&isCons(s,i))i++;}return m;}
  function hasV(s){for(let i=0;i<s.length;i++)if(!isCons(s,i))return true;return false;}
  function dblC(s){const n=s.length;return n>1&&s[n-1]===s[n-2]&&isCons(s,n-1);}
  function cvc(s){const n=s.length;return n>=3&&isCons(s,n-3)&&!isCons(s,n-2)&&isCons(s,n-1)&&!'wxy'.includes(s[n-1]);}
  const STEP4=['ement','ance','ence','able','ible','ment','ant','ent','ion','ism','ate','iti','ous','ive','ize','al','er','ic','ou'];
  function stem(w){
    if(w.length<=2||!/^[a-z]+$/.test(w))return w;
    if(w.endsWith('sses'))w=w.slice(0,-2);else if(w.endsWith('ies'))w=w.slice(0,-2);else if(w.endsWith('ss')){}else if(w.endsWith('s'))w=w.slice(0,-1);
    let f=false;
    if(w.endsWith('eed')){if(measure(w.slice(0,-3))>0)w=w.slice(0,-1);}
    else if(w.endsWith('ed')&&hasV(w.slice(0,-2))){w=w.slice(0,-2);f=true;}
    else if(w.endsWith('ing')&&hasV(w.slice(0,-3))){w=w.slice(0,-3);f=true;}
    if(f){if(/(at|bl|iz)$/.test(w))w+='e';else if(dblC(w)&&!/[lsz]$/.test(w))w=w.slice(0,-1);else if(measure(w)===1&&cvc(w))w+='e';}
    if(w.endsWith('y')&&hasV(w.slice(0,-1)))w=w.slice(0,-1)+'i';
    const rep=(list)=>{for(const [a,b] of list){if(w.endsWith(a)){const st=w.slice(0,-a.length);if(measure(st)>0)w=st+b;return;}}};
    rep([['ational','ate'],['tional','tion'],['enci','ence'],['anci','ance'],['izer','ize'],['abli','able'],['alli','al'],['entli','ent'],['eli','e'],['ousli','ous'],['ization','ize'],['ation','ate'],['ator','ate'],['alism','al'],['iveness','ive'],['fulness','ful'],['ousness','ous'],['aliti','al'],['iviti','ive'],['biliti','ble']]);
    rep([['icate','ic'],['ative',''],['alize','al'],['iciti','ic'],['ical','ic'],['ful',''],['ness','']]);
    for(const a of STEP4){if(w.endsWith(a)){const st=w.slice(0,-a.length);if(measure(st)>1&&(a!=='ion'||/[st]$/.test(st)))w=st;break;}}
    if(w.endsWith('e')){const st=w.slice(0,-1),m=measure(st);if(m>1||(m===1&&!cvc(st)))w=st;}
    if(measure(w)>1&&dblC(w)&&w.endsWith('l'))w=w.slice(0,-1);
    return w;
  }
  function lemma(w){
    if(!/^[a-z]+$/.test(w))return w;
    if(L.lemmaLexicon[w])return L.lemmaLexicon[w];
    if(w.endsWith('ies')&&w.length>4)return w.slice(0,-3)+'y';
    if(w.endsWith('sses'))return w.slice(0,-2);
    if(w.endsWith('s')&&!/(ss|us|is)$/.test(w)&&w.length>3)return w.slice(0,-1);
    return w;
  }
  function tokenize(s){return s.match(/[A-Za-z]+\d+[A-Za-z]*|\d+(?:\.\d+)?|[A-Za-z]+(?:\/[A-Za-z]+)*|&|[^\s\w]/g)||[];}
  function esc(s){return String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));}
  function step(title,why,body){return `<div class="step"><h4>${title}</h4><div class="why">${why}</div>${body}</div>`;}

  function run(){
    if(!L)return;
    const $=id=>document.getElementById(id);
    const txt=$('labText').value.trim();
    const rmStop=$('optStop').checked, keepNeg=$('optKeepNeg').checked;
    const STOP=new Set(L.stopWords), NEGW=new Set(L.negationWords), ABBR=L.abbreviations;
    const out=[];

    // 1. sentences
    const sents=txt.split(/(?<=[.!?])\s+(?=[A-Z0-9])/).filter(Boolean);
    out.push(step('1. Sentence segmentation','Split on sentence-final punctuation followed by a capital letter. Periods inside abbreviations (b.i.d., Dr.) are a classic failure point for this kind of rule.',
      sents.map((s,i)=>`<div class="sent"><b>S${i+1}</b> ${esc(s)}</div>`).join('')));

    // 2. tokens
    const toks=sents.map(tokenize);
    out.push(step('2. Tokenization','A rule-based tokenizer: keeps “y/o”, “h/o”, “T2DM” and “x3d” intact, but splits “500mg” into number + unit so that a dose can be extracted.',
      toks.map((ts,i)=>`<div><b>S${i+1}</b> ${ts.map(t=>`<span class="tok">${esc(t)}</span>`).join('')}</div>`).join('')+`<div class="why" style="margin-top:6px">${toks.flat().length} tokens</div>`));

    // 3. normalization + abbreviation expansion
    const expSents=[]; const amb=[];
    const normHTML=toks.map((ts,i)=>{const words=[];
      const chips=ts.map(t=>{const low=t.toLowerCase();const m=low.match(/^x(\d+)([dwm])$/);
        if(m){const e=`for ${m[1]} ${{d:'days',w:'weeks',m:'months'}[m[2]]}`;words.push(...e.split(' '));return `<span class="tok exp" title="${esc(t)}">${e}</span>`;}
        if(t==='M'||t==='F'){const e=t==='M'?'male':'female';words.push(e);return `<span class="tok exp" title="${t}">${e}</span>`;}
        if(ABBR[low]&&(low.length>1||low==='&')){const senses=ABBR[low];words.push(...senses[0].split(' '));
          if(senses.length>1){amb.push(`<b>${esc(t)}</b>: chose “${senses[0]}”, but it could also mean ${senses.slice(1).map(s=>'“'+s+'”').join(', ')}`);return `<span class="tok amb" title="Ambiguous: ${esc(senses.join(' / '))}">${senses[0]} ⚠</span>`;}
          return senses[0]===low?`<span class="tok">${low}</span>`:`<span class="tok exp" title="${esc(t)}">${senses[0]}</span>`;}
        if(/^[.,;:!?]$/.test(t))return '';
        words.push(low);return `<span class="tok">${esc(low)}</span>`;}).join('');
      expSents.push(words);return `<div><b>S${i+1}</b> ${chips}</div>`;}).join('');
    out.push(step('3. Normalization & abbreviation expansion','Lower-casing, punctuation removal and dictionary-based expansion. Green = expanded; red ⚠ = ambiguous abbreviation, where a real system must use context to choose the sense.',
      normHTML+(amb.length?`<div class="warn" style="margin-top:8px"><b class="t">Ambiguity detected</b>${amb.join('<br>')}</div>`:'')));

    // 4. stop words
    const kept=[];
    const stopHTML=expSents.map((ws,i)=>{const k=[];const h=ws.map(w=>{const isNeg=NEGW.has(w);const remove=rmStop&&(STOP.has(w)||(isNeg&&!keepNeg));
        if(!remove)k.push(w);return `<span class="tok ${remove?'gone':''} ${isNeg?'neg':''}">${esc(w)}</span>`;}).join('');kept.push(k);return `<div><b>S${i+1}</b> ${h}</div>`;}).join('');
    const negLost=rmStop&&!keepNeg&&expSents.flat().some(w=>NEGW.has(w));
    out.push(step('4. Stop-word removal','Very frequent function words are removed (struck through). Negation words are outlined in red.',
      stopHTML+(negLost?`<div class="warn" style="margin-top:8px"><b class="t">Meaning reversed</b>Negation words were removed. “denies chest pain” now reads as “chest pain”. Re-tick “Keep negation words”.</div>`:'')));

    // 5. stem vs lemma
    const seen=new Set(), rows=[];
    kept.flat().forEach(w=>{if(!/^[a-z]{3,}$/.test(w)||seen.has(w))return;seen.add(w);const s=stem(w),l=lemma(w);if(s!==w||l!==w)rows.push([w,s,l]);});
    out.push(step('5. Stemming vs lemmatization','Only words changed by at least one method are shown. The stemmer follows Porter’s rules; the lemmatizer is a small demonstration lexicon plus plural rules.',
      rows.length?`<div class="tw"><table class="t" style="min-width:0"><tr><th>Word</th><th>Porter stem</th><th>Lemma</th></tr>${rows.map(r=>`<tr><td>${r[0]}</td><td><span class="mono">${r[1]}</span></td><td><span class="mono">${r[2]}</span></td></tr>`).join('')}</table></div>`:'<div class="why">No inflected words to reduce.</div>'));

    // 6. concepts + context (NegEx / ConText-style)
    const found=[];
    expSents.forEach((ws,i)=>{const s=' '+ws.join(' ')+' ';
      L.concepts.forEach(([c,type])=>{const idx=s.indexOf(' '+c+' ');if(idx<0)return;
        if(c==='diabetes mellitus'&&s.includes('type 2 diabetes mellitus'))return;
        const before=s.slice(0,idx+1);
        const near=' '+before.trim().split(' ').slice(-8).join(' ')+' ';
        const lastTerm=Math.max(...L.terminators.map(t=>before.lastIndexOf(' '+t+' ')));
        const scope=lastTerm>=0?before.slice(lastTerm):before;
        let status='Present',cls='b-present';
        if(L.negationTriggers.some(t=>scope.includes(' '+t+' '))){status='Negated';cls='b-neg';}
        else if(/ (rule out|possible|probable|cannot rule out) /.test(scope)){status='Uncertain';cls='b-hyp';}
        if(/ (family history|mother|father|sister|brother) /.test(' '+before)){status+=' · family member';if(!status.startsWith('Negated'))cls='b-fam';}
        else if(/ history of /.test(near)&&!/ (complains of|presents with) /.test(near.slice(near.lastIndexOf(' history of ')))&&!status.startsWith('Negated')){status='Historical';cls='b-hist';}
        found.push(`<div class="sent"><b>${c}</b> <span class="why">(${type}, S${i+1})</span><span class="badge ${cls}">${status}</span></div>`);});});
    out.push(step('6. Concept detection with context (NegEx / ConText-style)','Concepts are matched from a small dictionary on the expanded text. Their status is set from trigger words in the same sentence (no, denies, without → negated; rule out → uncertain; family history → experiencer), stopping at words such as “but”.',
      found.length?found.join(''):'<div class="why">No dictionary concepts found. Try a sample note.</div>'));

    $('labOut').innerHTML=out.join('');
  }

  function init(data){
    L=data;
    const $=id=>document.getElementById(id);
    $('labText').value=L.samples[0];
    ['labText','optStop','optKeepNeg'].forEach(id=>$(id).addEventListener('input',run));
    document.querySelectorAll('[data-sample]').forEach(b=>b.onclick=()=>{$('labText').value=L.samples[+b.dataset.sample]||'';run();});
  }
  window.Lab={init,run,stem,lemma};
})();
