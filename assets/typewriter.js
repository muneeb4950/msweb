/* Typewriter effect for the page hero heading (h1.reveal with the hero classes). */
(function(){
  var h=document.querySelector('h1.reveal.font-heading.text-3xl.font-extrabold.leading-tight');
  if(!h||(window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches))return;
  var full=h.textContent.trim(); if(!full)return;
  h.setAttribute('aria-label',full);
  h.style.minHeight=h.getBoundingClientRect().height+'px'; /* no layout jump while typing */
  h.textContent='';
  var cur=document.createElement('span');
  cur.setAttribute('aria-hidden','true');
  cur.style.cssText='display:inline-block;width:2px;height:.9em;margin-left:3px;vertical-align:-.1em;background:currentColor;animation:mstwblink .8s steps(1) infinite';
  var st=document.createElement('style');
  st.textContent='@keyframes mstwblink{50%{opacity:0}}';
  document.head.appendChild(st);
  var txt=document.createTextNode(''); h.appendChild(txt); h.appendChild(cur);
  var i=0,started=false;
  function type(){
    i++; txt.nodeValue=full.slice(0,i);
    if(i<full.length) setTimeout(type,45);
    else setTimeout(function(){cur.remove();},1800);
  }
  function start(){ if(started)return; started=true; type(); }
  if('IntersectionObserver' in window){
    new IntersectionObserver(function(e,o){ if(e[0].isIntersecting){o.disconnect();start();} }).observe(h);
  } else start();
})();
