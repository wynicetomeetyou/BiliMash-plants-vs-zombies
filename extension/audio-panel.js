// Audio UI lives beside the tools; audio instances stay in the isolated game.
(() => {
 'use strict';
 function create({controls,send}){
  const toolbar=controls.querySelector('.yard-toolbar'),button=document.createElement('button');button.type='button';button.className='yard-audio-tool';button.disabled=true;BiliMashIcons.decorate(button,'volume-2','声音设置','声音：音乐与音效');button.setAttribute('aria-expanded','false');toolbar.insertBefore(button,toolbar.querySelector('.yard-menu'));
  const panel=document.createElement('section');panel.className='yard-audio-panel';panel.hidden=true;panel.setAttribute('role','dialog');panel.setAttribute('aria-label','声音设置');
  const heading=document.createElement('strong'),close=document.createElement('button');heading.textContent='声音';close.type='button';close.textContent='关闭';close.setAttribute('aria-label','关闭声音设置');panel.append(heading,close);
  const inputs={},toggles={},values={};
  const command=(control,value)=>send({type:'AUDIO_CONTROL',control,...(value===undefined?{}:{value})});
  for(const [kind,label,id] of [['music','音乐','music'],['sound','音效','sound']]){
   const row=document.createElement('div');row.className='yard-audio-row';const toggle=document.createElement('button'),input=document.createElement('input'),value=document.createElement('output');toggle.type='button';toggle.id=id+'-toggle';toggle.textContent=label+'：开';toggle.disabled=true;toggle.onclick=()=>command(kind);
   input.type='range';input.id=id+'-volume';input.min=0;input.max=100;input.step=1;input.disabled=true;input.setAttribute('aria-label',kind==='music'?'背景音乐音量':'音效音量');input.oninput=()=>{value.textContent=input.value+'%';command(kind+'-volume',Number(input.value));};
   row.append(toggle,input,value);panel.append(row);inputs[kind]=input;toggles[kind]=toggle;values[kind]=value;
  }
  const preview=document.createElement('button');preview.type='button';preview.id='sound-preview';preview.textContent='试听命中';preview.title='开始本局后，开启音效并调高音量即可试听';preview.disabled=true;preview.onclick=()=>command('preview');panel.append(preview);
  const status=document.createElement('p');status.setAttribute('role','status');status.hidden=true;panel.append(status);controls.append(panel);
  function hide(){panel.hidden=true;button.setAttribute('aria-expanded','false');button.focus();}
  close.onclick=hide;button.onclick=()=>{if(!panel.hidden){hide();return;}controls.querySelector('.yard-panel:not([hidden]) .yard-panel-close')?.click();panel.hidden=false;button.setAttribute('aria-expanded','true');controls.querySelector('.native-bar').hidden=true;command('state');close.focus();};
  const menu=toolbar.querySelector('.yard-menu'),menuOpened=()=>{panel.hidden=true;button.setAttribute('aria-expanded','false');};menu.addEventListener('click',menuOpened);
  const key=e=>{if(!panel.hidden&&e.key==='Escape'){e.preventDefault();e.stopPropagation();hide();}};controls.addEventListener('keydown',key);
  return Object.freeze({enable(){button.disabled=false;},update(raw){const s=BiliMashSurfaceProtocol.audioState(raw);if(!s)return;
   for(const [kind,label] of [['music','音乐'],['sound','音效']]){const enabled=s[kind+'Enabled'];toggles[kind].disabled=false;toggles[kind].textContent=label+'：'+(s[kind+'Failed']?(kind==='music'?'重试':'不可用'):enabled?'开':'关');toggles[kind].setAttribute('aria-pressed',String(enabled));inputs[kind].disabled=false;inputs[kind].value=s[kind+'Volume'];values[kind].textContent=inputs[kind].value+'%';}
   preview.disabled=s.previewDisabled;status.hidden=!s.musicFailed&&!s.soundFailed;status.textContent=s.musicFailed?'音乐暂时无法播放，点击重试。':s.soundFailed?'音效暂时不可用。':'';
  },dispose(){controls.removeEventListener('keydown',key);menu.removeEventListener('click',menuOpened);button.remove();panel.remove();}});
 }
 globalThis.BiliMashAudioPanel=Object.freeze({create});
})();
