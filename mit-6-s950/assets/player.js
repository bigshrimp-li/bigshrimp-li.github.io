const pages=document.getElementById('pages'), stage=document.getElementById('stage');
const prev=document.getElementById('prev'),next=document.getElementById('next'),counter=document.getElementById('count'),slider=document.getElementById('slider'),caption=document.getElementById('caption'),comments=document.getElementById('comments');
let current=0;
slider.max=deck.length;
function resize(){
  const scale=Math.min(stage.clientWidth/960,stage.clientHeight/540);
  pages.style.cssText='transform:scale('+scale+');left:'+((stage.clientWidth-960*scale)/2)+'px;top:'+((stage.clientHeight-540*scale)/2)+'px;';
}
new ResizeObserver(resize).observe(stage);
function fit(scope){
  for(const box of scope.querySelectorAll('.box')){
    const text=box.firstElementChild;
    let s=Number(box.dataset.size);
    const w=box.offsetWidth,h=box.offsetHeight;
    text.style.fontSize=s+'px';
    for(let k=0;k<16;k++){
      if(text.scrollWidth<=w+1 && text.scrollHeight<=h+1) break;
      const factor=Math.min(w/Math.max(1,text.scrollWidth),Math.sqrt(h/Math.max(1,text.scrollHeight)));
      s*=Math.max(.70,Math.min(.983,factor));
      text.style.fontSize=s+'px';
    }
  }
}
function createSlide(num){
  const entry=deck[num-1];
  const el=document.createElement('section');
  el.className='slide';el.setAttribute('aria-label','第 '+num+' 页');el.dataset.page=num;
  const layer=el.appendChild(document.createElement('div'));
  layer.className='layer';
  const photo=layer.appendChild(new Image());
  photo.className='paper';photo.alt=entry.note||'';photo.src='frames/'+num+'.webp';photo.draggable=false;
  for(const item of entry.b){
    const [x,y,w,h,s,c,cls,content,k]=item;
    const box=layer.appendChild(document.createElement('div'));
    box.className='box';box.style.cssText='left:'+x+'px;top:'+y+'px;width:'+w+'px;height:'+h+'px;color:'+c;
    box.dataset.size=s;box.dataset.key=k;
    const txt=box.appendChild(document.createElement('span'));
    txt.className='label '+cls;txt.textContent=content;
    if(cls.includes('bold'))txt.style.fontWeight='bold';
    if(cls.includes('italic'))txt.style.fontStyle='italic';
  }
  for(const link of entry.links){
    const a=layer.appendChild(document.createElement('a')),r=link.rect;
    a.className='hot';a.href=location.protocol==='file:'&&link.local?link.local:link.url;
    a.target=link.inside?'_top':'_blank';a.rel='noopener noreferrer';
    a.title=link.name||new URL(a.href).hostname;a.setAttribute('aria-label',a.title);
    a.style.cssText='left:'+r[0]+'px;top:'+r[1]+'px;width:'+(r[2]-r[0])+'px;height:'+(r[3]-r[1])+'px';
  }
  if(entry.inline){
    const note=el.appendChild(document.createElement('div'));
    note.className='translation';note.textContent=entry.note;
    let height=entry.note.length>180?191:entry.note.length>100?144:entry.note.length>48?96:66;
    height+=Math.min(60,(entry.note.match(/\n/g)||[]).length*12);
    if(entry.note.length>210)note.style.fontSize='17px';
    note.style.height=height+'px';
    layer.style.transform='scale('+((540-height)/540)+')';
  }
  return el;
}
function openNotes(open){
  comments.hidden=!open;
  caption.setAttribute('aria-pressed',String(open));
  if(open){
    comments.replaceChildren(); const heading=comments.appendChild(document.createElement('strong'));heading.textContent='图中文字译文';
    comments.append(document.createTextNode(deck[current-1].note));
    comments.scrollTop=0;
  }
}
function show(n,tell=true){
  const num=Math.max(1,Math.min(deck.length,parseInt(n,10)||1));
  if(current===num)return;
  current=num;openNotes(false);
  const el=createSlide(num);
  pages.replaceChildren(el);fit(el);
  prev.disabled=num===1;next.disabled=num===deck.length;
  counter.textContent=num+' / '+deck.length;slider.value=num;
  caption.hidden=!deck[num-1].note;
  if(tell && window.parent!==window)window.parent.postMessage({type:'slide',page:num},'*');
  if(tell && window.parent===window)history.replaceState(null,'','#slide-'+num);
  if(num<deck.length)new Image().src='frames/'+(num+1)+'.webp';
}
prev.onclick=()=>show(current-1);next.onclick=()=>show(current+1);
slider.oninput=()=>show(slider.value);
caption.onclick=()=>openNotes(comments.hidden);
const fullscreen=document.getElementById('fullscreen');
fullscreen.onclick=async()=>{
  if(document.fullscreenElement)return document.exitFullscreen();
  try{await document.documentElement.requestFullscreen()}catch{window.open('player.html#slide-'+current,'_blank','noopener')}
};
document.addEventListener('fullscreenchange',()=>fullscreen.title=document.fullscreenElement?'退出全屏':'全屏');
function command(k){
  if(['ArrowRight','PageDown',' '].includes(k))show(current+1);
  if(['ArrowLeft','PageUp'].includes(k))show(current-1);
  if(k==='Home')show(1);
  if(k==='End')show(deck.length);
  if(k==='Escape')openNotes(false);
}
window.addEventListener('keydown',e=>{
  if(e.ctrlKey||e.metaKey||e.altKey||e.target===slider||e.key===' '&&e.target.matches('button'))return;
  if(['ArrowRight','PageDown',' ','ArrowLeft','PageUp','Home','End','Escape'].includes(e.key)){e.preventDefault();command(e.key)}
});
window.addEventListener('message',e=>{
  if(e.source!==window.parent)return;
  if(e.data?.type==='select')show(e.data.page,false);
  if(e.data?.type==='key')command(e.data.key);
});
let start;
stage.addEventListener('touchstart',e=>{start=e.touches.length===1?e.touches[0]:null},{passive:true});
stage.addEventListener('touchend',e=>{if(!start)return;const dx=e.changedTouches[0].clientX-start.clientX,dy=e.changedTouches[0].clientY-start.clientY;if(Math.abs(dx)>38&&Math.abs(dx)>Math.abs(dy)*1.5)show(current+(dx>0?-1:1));start=null},{passive:true});
function allSlides(){
  const items=deck.map((_,i)=>createSlide(i+1));pages.replaceChildren(...items);fit(pages);
}
window.addEventListener('beforeprint',()=>{if(pages.children.length===1)allSlides()});
window.addEventListener('afterprint',()=>{const n=current;current=0;show(n,false)});
resize();show(Number(location.hash.split('-')[1])||1,false);
