const pages=document.getElementById('pages'), stage=document.getElementById('stage');
const prev=document.getElementById('prev'),next=document.getElementById('next'),counter=document.getElementById('count'),slider=document.getElementById('slider');
let current=0;
slider.max=deck.length;
function resize(){
  const scale=Math.min(stage.clientWidth/960,stage.clientHeight/540);
  pages.style.cssText='transform:scale('+scale+');left:'+((stage.clientWidth-960*scale)/2)+'px;top:'+((stage.clientHeight-540*scale)/2)+'px;';
}
new ResizeObserver(resize).observe(stage);
function createSlide(num){
  const entry=deck[num-1];
  const el=document.createElement('section');
  el.className='slide';el.setAttribute('aria-label','第 '+num+' 页');el.dataset.page=num;
  const layer=el.appendChild(document.createElement('div'));
  layer.className='layer';
  const photo=layer.appendChild(new Image());
  photo.className='paper';photo.lang='en';photo.alt=entry.text||('Slide '+num);photo.src='frames/'+num+'.webp?v=35e044c';photo.draggable=false;
  for(const link of entry.links){
    const a=layer.appendChild(document.createElement('a')),r=link.rect;
    a.className='hot';a.href=location.protocol==='file:'&&link.local?link.local:link.url;
    a.target=link.inside?'_top':'_blank';a.rel='noopener noreferrer';
    a.title=link.name||new URL(a.href).hostname;a.setAttribute('aria-label',a.title);
    a.style.cssText='left:'+r[0]+'px;top:'+r[1]+'px;width:'+(r[2]-r[0])+'px;height:'+(r[3]-r[1])+'px';
  }
  return el;
}
function show(n,tell=true){
  const num=Math.max(1,Math.min(deck.length,parseInt(n,10)||1));
  if(current===num)return;
  current=num;
  const el=createSlide(num);
  pages.replaceChildren(el);
  prev.disabled=num===1;next.disabled=num===deck.length;
  counter.textContent=num+' / '+deck.length;slider.value=num;
  if(tell && window.parent!==window)window.parent.postMessage({type:'slide',page:num},'*');
  if(tell && window.parent===window)history.replaceState(null,'','#slide-'+num);
  if(num<deck.length)new Image().src='frames/'+(num+1)+'.webp?v=35e044c';
}
prev.onclick=()=>show(current-1);next.onclick=()=>show(current+1);
slider.oninput=()=>show(slider.value);
const fullscreen=document.getElementById('fullscreen');
fullscreen.onclick=async()=>{
  if(document.fullscreenElement)return document.exitFullscreen();
  try{await document.documentElement.requestFullscreen()}catch{window.open('player.html?v=35e044c#slide-'+current,'_blank','noopener')}
};
document.addEventListener('fullscreenchange',()=>fullscreen.title=document.fullscreenElement?'退出全屏':'全屏');
function command(k){
  if(['ArrowRight','PageDown',' '].includes(k))show(current+1);
  if(['ArrowLeft','PageUp'].includes(k))show(current-1);
  if(k==='Home')show(1);
  if(k==='End')show(deck.length);
}
window.addEventListener('keydown',e=>{
  if(e.ctrlKey||e.metaKey||e.altKey||e.target===slider||e.key===' '&&e.target.matches('button'))return;
  if(['ArrowRight','PageDown',' ','ArrowLeft','PageUp','Home','End'].includes(e.key)){e.preventDefault();command(e.key)}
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
  const items=deck.map((_,i)=>createSlide(i+1));pages.replaceChildren(...items);
}
window.addEventListener('beforeprint',()=>{if(pages.children.length===1)allSlides()});
window.addEventListener('afterprint',()=>{const n=current;current=0;show(n,false)});
resize();show(Number(location.hash.split('-')[1])||1,false);
