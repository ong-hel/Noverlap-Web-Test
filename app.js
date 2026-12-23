'use strict';
const $=id=>document.getElementById(id), KEY='noverlap-web-save-v1', keys=['6-hard-v061','8-1-krazydad-v1b1-5','10-2-krazydad-two-stars-v1b1-5'], PACK2_KEY='8-1-original-pack2-v1', sizes=[6,8,10], palette=['#9fb2c7','#c9b48c','#a3ba9f','#b8a5c3','#c7a39f','#b2b6ba','#96bab6','#c9a788','#b6bc92','#b0a190'];
const fresh=()=>({schema:1,level:0,mediumPack:1,colored:true,auto:false,records:{}});let state=fresh(),history=[],pencil=false,eraser=false;try{const raw=localStorage.getItem(KEY);if(raw)state=JSON.parse(raw)}catch(e){$('status').textContent='Save could not be loaded.'}
// Legacy saves use the original storage key and pack 1 record ID.
const PACK1_COUNT=LIB['8-1'].length, PACK2_COUNT=MEDIUM_PACK_2.length;
const dataKey=()=>state.level===1&&state.mediumPack===2?PACK2_KEY:keys[state.level];
function singleSolution(r,size){
  let cols=new Set(),used=new Set(),chosen=[];
  function search(row){
    if(row===size)return true;
    for(let c=0;c<size;c++){
      let region=r[row*size+c];
      if(cols.has(c)||used.has(region)||(row&&Math.abs(chosen[row-1]-c)<=1))continue;
      cols.add(c);used.add(region);chosen.push(c);
      if(search(row+1))return true;
      chosen.pop();cols.delete(c);used.delete(region);
    }
    return false;
  }
  if(!search(0))return null;
  return r.map((_,i)=>chosen[Math.floor(i/size)]===i%size?2:1);
}
function newRecord(){return {index:0,board:[],completed:false,unlocked:0,solvedIndices:[],revealed:[],drafts:{},revealOriginals:{},revealAutoDots:{}}}
function migratePacks(x){
  // v0.1.2: no mediumPack field, original 120-puzzle record remains unchanged.
  // v0.1.3: if the merged library was played, split all indexed data into two records.
  if(x.mediumPack===1||x.mediumPack===2)return;
  x.mediumPack=1;
  const a=x.records[keys[1]], cutoff=PACK1_COUNT;
  if(!a)return;
  const merged=a.unlocked>=cutoff||a.index>cutoff||
    (a.index===cutoff&&a.board.length>0)||
    [...a.solvedIndices,...a.revealed,...Object.keys(a.drafts).map(Number),
      ...Object.keys(a.revealOriginals).map(Number),...Object.keys(a.revealAutoDots).map(Number)].some(i=>i>=cutoff);
  if(!merged)return;
  function split(start,count,library){
    const end=start+count, within=i=>i>=start&&i<end;
    const list=arr=>arr.filter(within).map(i=>i-start);
    const map=obj=>Object.fromEntries(Object.entries(obj).filter(([i])=>within(Number(i))).map(([i,v])=>[Number(i)-start,v]));
    const p={...newRecord(),unlocked:Math.max(0,Math.min(count-1,a.unlocked-start)),
      solvedIndices:list(a.solvedIndices),revealed:list(a.revealed),
      drafts:map(a.drafts),revealOriginals:map(a.revealOriginals),revealAutoDots:map(a.revealAutoDots)};
    if(a.index>=end){p.index=count;return p}
    if(a.index>=start){p.index=a.index-start;p.board=a.board;p.completed=a.completed;p.unlocked=Math.max(p.unlocked,p.index);return p}
    // The other pack was active at the time of the merged save.
    // Restore this pack's latest unlocked board using its saved draft or completion history.
    p.index=p.unlocked;
    if(p.drafts[p.index])p.board=p.drafts[p.index];
    else if(p.solvedIndices.includes(p.index)||p.revealed.includes(p.index)){
      p.board=singleSolution([...library[p.index]].map(Number),8)||[];
      p.completed=p.board.length===64;
    }
    return p;
  }
  x.records[keys[1]]=split(0,PACK1_COUNT,LIB['8-1']);
  x.records[PACK2_KEY]=split(PACK1_COUNT,PACK2_COUNT,MEDIUM_PACK_2);
  if(a.index>=cutoff)x.mediumPack=2;
}
function validateSave(x){
  if(!x||x.schema!==1||!Number.isInteger(x.level)||x.level<0||x.level>2||
     typeof x.colored!=='boolean'||typeof x.auto!=='boolean'||!x.records||
     typeof x.records!=='object'||Array.isArray(x.records))throw Error();
  const legacy=x.mediumPack===undefined;
  if(!legacy&&x.mediumPack!==1&&x.mediumPack!==2)throw Error();
  for(const [k,a] of Object.entries(x.records)){
    let l=keys.indexOf(k),size=sizes[l],len=l<0?undefined:LIB[`${size}-${l}`]?.length;
    if(k===PACK2_KEY&&!legacy){size=8;len=PACK2_COUNT}
    else if(k===keys[1]&&legacy)len=PACK1_COUNT+PACK2_COUNT;
    if(!a||!len||!Number.isInteger(a.index)||a.index<0||a.index>len||
      !Number.isInteger(a.unlocked)||a.unlocked<0||a.unlocked>=len||
      !Array.isArray(a.board)||![0,size*size].includes(a.board.length)||
      !a.board.every(v=>Number.isInteger(v)&&v>=0&&v<=4)||
      !Array.isArray(a.solvedIndices)||!Array.isArray(a.revealed)||
      !a.drafts||!a.revealOriginals||!a.revealAutoDots)throw Error();
  }
}
migratePacks(state);
const n=()=>sizes[state.level],quota=()=>n()===10?2:1, puzzles=()=>state.level===1&&state.mediumPack===2?MEDIUM_PACK_2:LIB[`${n()}-${state.level}`], p=()=>state.records[dataKey()]??=newRecord(), finished=()=>p().index>=puzzles().length, board=()=>p().board.length===n()*n()?p().board:Array(n()*n()).fill(0), regions=()=>finished()?[]:[...puzzles()[p().index]].map(Number), stars=b=>b.flatMap((v,i)=>v===2?[i]:[]), near=(i,j)=>Math.abs(Math.floor(i/n())-Math.floor(j/n()))<=1&&Math.abs(i%n()-j%n())<=1;
function blocked(i,b=board()){let r=regions(),s=stars(b).filter(j=>j!==i);return s.some(j=>near(i,j))||s.filter(j=>Math.floor(j/n())===Math.floor(i/n())).length>=quota()||s.filter(j=>j%n()===i%n()).length>=quota()||s.filter(j=>r[j]===r[i]).length>=quota()}
function solved(b){let s=stars(b),r=regions();return s.length===n()*quota()&&Array.from({length:n()},(_,k)=>k).every(k=>s.filter(i=>Math.floor(i/n())===k).length===quota()&&s.filter(i=>i%n()===k).length===quota()&&s.filter(i=>r[i]===k).length===quota())&&!s.some(i=>s.some(j=>i!==j&&near(i,j)))}
function solution(){if(n()===10)return [...HARD[p().index]].map(Number);return singleSolution(regions(),n())}
function save(){try{localStorage.setItem(KEY,JSON.stringify(state));$('status').textContent=''}catch(e){$('status').textContent='Save failed — export a backup in Settings.'}}
function resetModes(){history=[];pencil=eraser=false}function commit(b){let a=p();a.board=b;a.completed=solved(b)&&(state.auto||b.every(v=>v===1||v===2));if(a.completed){a.board=b.map(v=>v===2?2:1);pencil=eraser=false;if(!a.solvedIndices.includes(a.index))a.solvedIndices.push(a.index);a.revealed=a.revealed.filter(i=>i!==a.index);delete a.drafts[a.index];delete a.revealOriginals[a.index];delete a.revealAutoDots[a.index]}save();render();if(a.completed)modal('Puzzle Complete!','',[['Keep Board',()=>{}],['Next Puzzle',advance]])}
function tap(i){if(p().completed)return;let b=board().slice(),v=b[i];if(eraser&&!v)return;history.push(b.slice());b[i]=eraser?0:pencil?[3,3,4,4,0][v]:[1,2,0,1,2][v];commit(b)}
function navigate(next){let a=p();if(next===a.index||next<0||next>a.unlocked||next>=puzzles().length)return;if(!a.completed&&!finished())a.drafts[a.index]=board().slice();a.index=next;a.board=a.drafts[next]||[];a.completed=false;if(!a.drafts[next]&&(a.solvedIndices.includes(next)||a.revealed.includes(next))){a.board=solution()||[];a.completed=true}resetModes();save();render()}
function advance(){let a=p();if(!a.completed&&a.index>=a.unlocked)return;a.unlocked=Math.max(a.unlocked,Math.min(a.index+1,puzzles().length-1));if(a.index+1===puzzles().length){a.index++;a.board=[];a.completed=false;resetModes();save();render()}else navigate(a.index+1)}
function restart(){let a=p();a.solvedIndices=a.solvedIndices.filter(i=>i!==a.index);a.revealed=a.revealed.filter(i=>i!==a.index);for(let k of ['drafts','revealOriginals','revealAutoDots'])delete a[k][a.index];a.board=[];a.completed=false;resetModes();save();render()}
function reveal(){let a=p(),b=solution();if(!b)return;a.revealOriginals[a.index]=board().slice();a.revealAutoDots[a.index]=state.auto?board().flatMap((v,i)=>[0,3,4].includes(v)&&blocked(i)?[i]:[]):[];a.board=b;a.completed=true;if(!a.revealed.includes(a.index))a.revealed.push(a.index);delete a.drafts[a.index];resetModes();save();render()}
let mediumButton=null,packMenu=null;
function closePackMenu(){
  if(packMenu)packMenu.hidden=true;
  if(mediumButton)mediumButton.setAttribute('aria-expanded','false');
}
function selectLibrary(level,pack=state.mediumPack){
  state.level=level;
  if(level===1)state.mediumPack=pack;
  resetModes();save();render();
}
function renderLevels(){
  const buttons=sizes.map((size,i)=>{
    const el=document.createElement('button');
    el.textContent=`${['Easy','Medium','Hard'][i]} (${size}x${size})`;
    el.className=i===state.level?'selected':'';
    el.setAttribute('aria-pressed',i===state.level?'true':'false');
    if(i!==1){el.onclick=()=>selectLibrary(i);return el}
    const wrap=document.createElement('div'),menu=document.createElement('div');
    wrap.className='medium-control';
    menu.className='pack-menu';menu.id='medium-pack-menu';menu.hidden=true;
    el.setAttribute('aria-haspopup','true');el.setAttribute('aria-controls',menu.id);
    el.setAttribute('aria-expanded','false');
    el.onclick=()=>{menu.hidden=!menu.hidden;el.setAttribute('aria-expanded',String(!menu.hidden))};
    for(const [pack,count] of [[1,PACK1_COUNT],[2,PACK2_COUNT]]){
      const b=document.createElement('button'),label=document.createElement('span'),total=document.createElement('span');
      label.textContent='Puzzle Pack '+pack;total.textContent=count+' puzzles';total.className='pack-count';
      b.className=state.level===1&&state.mediumPack===pack?'selected':'';
      b.setAttribute('aria-pressed',state.level===1&&state.mediumPack===pack?'true':'false');
      b.append(label,total);b.onclick=()=>{closePackMenu();selectLibrary(1,pack)};
      menu.append(b);
    }
    mediumButton=el;packMenu=menu;wrap.append(el,menu);return wrap;
  });
  $('levels').replaceChildren(...buttons);
  const packLabel=$('packLabel');
  packLabel.hidden=state.level!==1;
  packLabel.textContent=state.level===1?'Puzzle Pack '+state.mediumPack:'';
}
document.addEventListener('click',e=>{if(packMenu&&!packMenu.hidden&&!packMenu.contains(e.target)&&!mediumButton.contains(e.target))closePackMenu()});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&packMenu&&!packMenu.hidden){closePackMenu();mediumButton.focus()}});
function render(){let a=p(),b=board(),r=regions(),done=finished(),assisted=a.revealed.includes(a.index),count=new Set([...a.solvedIndices,...a.revealed]).size; renderLevels();$('title').textContent=done?'Library Complete!':`Puzzle ${a.index+1}${assisted?'*':''} of ${puzzles().length}`;$('stats').textContent=`${count}${a.revealed.length?'*':''} completed${done?'':` • ${stars(b).length} / ${n()*quota()} circles`}`;$('progress').max=puzzles().length;$('progress').value=count;$('revealed').disabled=!a.revealed.length;let grid=$('board');grid.classList.remove('highlighting-empty');let hasEmpty=false;grid.hidden=done;grid.style.display=done?'none':'grid';grid.style.gridTemplateColumns=`repeat(${n()},1fr)`;grid.style.setProperty('--gridink',state.colored?'#171717':'var(--ink)');grid.replaceChildren();if(!done)b.forEach((v,i)=>{let el=document.createElement('button'),row=Math.floor(i/n()),col=i%n(),auto=state.auto&&!a.completed&&[0,3,4].includes(v)&&blocked(i,b),preserved=assisted&&v===1&&a.revealAutoDots[a.index]?.includes(i),supplied=assisted&&!preserved&&a.revealOriginals[a.index]?.[i]!==v;const empty=v===0&&!auto;hasEmpty=hasEmpty||empty;el.className=empty?'cell empty-cell':'cell';el.style.background=state.colored?palette[r[i]]:'var(--bg)';for(let [side,edge] of [['Top',row===0||r[i-n()]!==r[i]],['Bottom',row===n()-1||r[i+n()]!==r[i]],['Left',col===0||r[i-1]!==r[i]],['Right',col===n()-1||r[i+1]!==r[i]]])if(edge)el.style['border'+side]='1.5px solid var(--gridink)';let mark=document.createElement('span');if(auto||v){mark.className=!auto&&[2,4].includes(v)?'mark':'cross';mark.style.color=auto?'var(--gridink)':[3,4].includes(v)?'#4091e6':supplied?'#a52129':'var(--gridink)';if(auto||preserved)mark.style.opacity='.35';el.append(mark)}el.setAttribute('aria-label',`Row ${row+1}, column ${col+1}, ${auto?'automatic X':['empty','X','circle','tentative X','tentative circle'][v]}`);el.onclick=()=>tap(i);grid.append(el)});$('rules').textContent=`Place ${quota()===2?'two circles':'one circle'} in every row, column and region. Circles cannot touch, even diagonally. Tap to cycle empty, X and circle. Use the pencil for tentative marks and the eraser to clear cells.`;$('undo').disabled=!history.length||a.completed||done;$('reveal').disabled=a.completed||done;$('restart').disabled=done||!b.some(Boolean);$('prev').disabled=a.index===0;$('next').disabled=done||(!a.completed&&a.index>=a.unlocked);$('jump').disabled=a.index>=a.unlocked;for(let [id,on] of [['auto',state.auto],['pencil',pencil],['eraser',eraser]]){$(id).classList.toggle('active',on);$(id).setAttribute('aria-pressed',on)}$('pencil').disabled=$('eraser').disabled=a.completed||done;$('highlightEmpty').disabled=done||a.completed||!hasEmpty;$('note').textContent=assisted?'* Solution revealed. Red marks show supplied or corrected answers. Restart and solve to remove the asterisk.':!done&&$('next').disabled?'Complete this puzzle to unlock the next.':''}
function modal(title,body,actions){$('modalTitle').textContent=title;let target=$('modalBody');target.replaceChildren();if(typeof body==='string')target.textContent=body;else target.append(body);$('modalActions').replaceChildren(...actions.map(([label,fn])=>{let b=document.createElement('button');b.textContent=label;if(title==='Puzzle Complete!'&&label==='Next Puzzle'){b.className='primary-action';b.autofocus=true}b.onclick=()=>{$('modal').close();fn()};return b}));if(!$('modal').open)$('modal').showModal();if(title==='Puzzle Complete!')$('modalActions').querySelector('.primary-action')?.focus({preventScroll:true})}
// Visual-only cue; never changes or saves the puzzle or tool modes.
function highlightEmptyCells(){
  if($('highlightEmpty').disabled)return;
  const grid=$('board');
  grid.classList.remove('highlighting-empty');
  // Flush styles so a second tap restarts the two-pulse animation.
  void grid.offsetWidth;
  grid.classList.add('highlighting-empty');
}
$('highlightEmpty').onclick=highlightEmptyCells;
$('board').addEventListener('animationend',e=>{
  if(e.animationName==='noverlapEmptyPulse'||e.animationName==='noverlapEmptyStill')
    $('board').classList.remove('highlighting-empty');
});
function toggleAuto(){state.auto=!state.auto;if(state.auto&&!finished()&&!p().completed&&solved(board())){history.push(board().slice());commit(board())}else{save();render()}}
$('auto').onclick=toggleAuto;$('pencil').onclick=()=>{pencil=!pencil;eraser=false;render()};$('eraser').onclick=()=>{eraser=!eraser;pencil=false;render()};$('undo').onclick=()=>{if(history.length)commit(history.pop())};$('prev').onclick=()=>navigate(p().index-1);$('next').onclick=advance;$('jump').onclick=()=>navigate(p().unlocked);$('restart').onclick=()=>modal('Restart this puzzle?','This clears the board and removes this puzzle from your completed count. Previously unlocked puzzles remain available.',[['Cancel',()=>{}],['Restart',restart]]);$('reveal').onclick=()=>modal('Reveal the solution?','This counts as completed with an asterisk.',[['Cancel',()=>{}],['Reveal Solution',reveal]]);$('revealed').onclick=()=>{let box=document.createElement('div');for(let i of p().revealed.slice().sort((a,b)=>a-b)){let b=document.createElement('button');b.textContent=`Puzzle ${i+1}*`;b.onclick=()=>{$('modal').close();navigate(i)};box.append(b)}modal('Revealed Puzzles',box,[['Done',()=>{}]])};
$('settings').onclick=()=>{let box=document.createElement('div');for(let [label,key] of [['Colored Regions','colored'],['Automatic Xs','auto']]){let l=document.createElement('label'),input=document.createElement('input');input.type='checkbox';input.checked=state[key];input.onchange=()=>{if(key==='auto'){ $('modal').close();toggleAuto()}else{state[key]=input.checked;save();render()}};l.append(label,input);box.append(l)}for(let [label,fn] of [['Export Save Data',()=>{let url=URL.createObjectURL(new Blob([JSON.stringify(state,null,2)],{type:'application/json'})),a=document.createElement('a');a.href=url;a.download='noverlap-save.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}],['Import Save Data',()=>{$('modal').close();$('importFile').click()}],['Clear All Puzzle History',()=>modal('Clear all puzzle history?','All completed and unfinished puzzles will be reset.',[['Cancel',()=>{}],['Clear All',()=>{state.records={};resetModes();save();render()}]])]]){let b=document.createElement('button');b.textContent=label;b.onclick=fn;box.append(b)}modal('Settings',box,[['Done',()=>{}]])};
$('importFile').onchange=async e=>{try{let x=JSON.parse(await e.target.files[0].text());validateSave(x);migratePacks(x);validateSave(x);modal('Restore backup?','This replaces current web progress.',[['Cancel',()=>{}],['Restore',()=>{state=x;resetModes();save();render()}]])}catch{modal('Invalid backup','Choose a NOVERLAP-Web save file.',[['OK',()=>{}]])}e.target.value=''};
render();if('serviceWorker'in navigator&&location.protocol!=='file:')navigator.serviceWorker.register('./sw.js').catch(()=>{$('status').textContent='Offline setup failed. Reload online.'});
