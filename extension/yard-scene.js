// Reversible page skin. Original card nodes, links and inline styles are untouched.
(() => {
 'use strict';
 function create() {
  const html=document.documentElement, token='bilimash-pvz-yard';
  const owned=!html.classList.contains(token), originalClass=html.getAttribute('class');
  const background=chrome.runtime.getURL('pvz/assets/background1.jpg');
  const grass=chrome.runtime.getURL('pvz/assets/ui/grass.png');
  const style=document.createElement('style');style.dataset.bilimashYardStyle='';
  style.textContent=`
   html.${token}{--bg1:#d8eeea;--bg2:#b4dedc;--bg3:#9fc8d3;--text1:#142d4b;--text2:#265566;--text3:#365d71;--line_regular:#65a9b4;color-scheme:light;background:#174e72!important}
   html.${token} body{background:#174e72 url("${background}") center center/cover no-repeat fixed!important;color:#142d4b!important}
   html.${token} :is(.bili-feed4-layout,.bili-feed4,.recommended-container_floor-aside,.recommended-container_floor-aside>.container,.bili-header,.bili-header__channel,.bili-header__channel .channel-items__left,.bili-header__channel .channel-items__right,main){background-color:transparent!important;background-image:none!important}
   html.${token} :is(.bili-header__bar,.bili-header .slide-down){background:rgba(187,229,229,.96)!important;box-shadow:0 3px 0 #244878,0 6px 15px #15270b55!important}
   html.${token} .bili-header__bar a{color:#142d4b!important;text-shadow:none!important}
   html.${token} .bili-header__banner{background:#174e72 url("${background}") center top/100% auto no-repeat!important}
   html.${token} .bili-header__banner :is(.banner-img,.animated-banner,.taper-line){opacity:0!important;pointer-events:none!important}
   html.${token} :is(.channel-link,.channel-link__right){background:#b7dedc!important;color:#163649!important;border-color:#79acbc!important}
   html.${token} :is(.feed-roll-btn .roll-btn,.roll-btn,.watchlater-pip-button-inner){background:#b7dedc!important;color:#163649!important;border-color:#79acbc!important;box-shadow:0 2px 0 #326383!important}
   html.${token} :is(.roll-btn,.watchlater-pip-button-inner) :is(svg,span,.btn-icon,.btn-icon-inner){color:#163649!important}
   html.${token} :is(.roll-btn,.watchlater-pip-button-inner):hover{background:#def8ef!important;color:#163649!important}
   html.${token} .bili-video-card{background:#b7cfde!important;box-shadow:0 3px 0 #1f3c5d,0 7px 14px #18320955!important;border-radius:8px}
   html.${token} :is(.bili-video-card__wrap,.bili-video-card__info){background:transparent!important}
   html.${token} :is(.bili-video-card h3,.bili-video-card h3 a,.bili-video-card__info--tit,.bili-video-card__info--tit a){color:#142d4b!important;text-shadow:none!important}
   html.${token} :is(.bili-video-card__info--owner,.bili-video-card__info--author,.bili-video-card__info--date){color:#1e546c!important}
   html.${token} .yard-scenery{position:fixed;inset:0;pointer-events:none!important;z-index:-1;overflow:hidden;contain:strict;animation:bilimash-yard-enter .4s ease-out}
   html.${token} .yard-scenery>i{position:absolute;top:0;bottom:0;width:clamp(30px,7vw,130px);background-image:url("${background}");background-size:auto 100vh;filter:drop-shadow(0 0 5px #21361955)}
   html.${token} .yard-scenery>i:first-child{left:0;background-position:left center;mask-image:linear-gradient(90deg,#000 80%,transparent)}
   html.${token} .yard-scenery>i:last-child{right:0;background-position:right center;mask-image:linear-gradient(270deg,#000 80%,transparent)}
   html.${token} .yard-scenery::after{content:"";position:absolute;bottom:0;left:0;right:0;height:38px;background:url("${grass}") left bottom/auto 38px repeat-x;opacity:.85}
   @keyframes bilimash-yard-enter{from{opacity:0}to{opacity:1}}
   @media(max-width:1000px){html.${token} .yard-scenery>i{display:none}}
   @media(prefers-reduced-motion:reduce){html.${token} .yard-scenery{animation:none}}
  `;
  const scenery=document.createElement('div');scenery.className='yard-scenery';scenery.setAttribute('aria-hidden','true');scenery.inert=true;scenery.append(document.createElement('i'),document.createElement('i'));
  document.head.append(style);document.body.prepend(scenery);html.classList.add(token);
  let disposed=false;
  return Object.freeze({dispose(){if(disposed)return;disposed=true;style.remove();scenery.remove();if(owned)html.classList.remove(token);if(originalClass===null&&html.getAttribute('class')==='')html.removeAttribute('class');}});
 }
 globalThis.BiliMashYardScene=Object.freeze({create});
})();
