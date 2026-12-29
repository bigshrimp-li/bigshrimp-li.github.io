const player=document.getElementById('deck');
if(player){
  const position=()=>Number((location.hash.match(/^#slide-(\d+)$/)||[])[1])||1;
  const go=()=>player.contentWindow.postMessage({type:'select',page:position()},'*');
  window.addEventListener('hashchange',go);
  player.addEventListener('load',go);
  window.addEventListener('message',e=>{
    if(e.source!==player.contentWindow||e.data?.type!=='slide'||!Number.isInteger(e.data.page)) return;
    if(position()!==e.data.page)history.replaceState(null,'','#slide-'+e.data.page);
  });
  document.addEventListener('keydown',e=>{
    if(e.target.matches('input, button, a, textarea, select')||e.ctrlKey||e.metaKey||e.altKey) return;
    if(['ArrowLeft','ArrowRight','PageUp','PageDown'].includes(e.key)){
      e.preventDefault();player.contentWindow.postMessage({type:'key',key:e.key},'*');
    }
  });
}
