// The original audio controls remain the single owner of state and side effects.
(() => {
 'use strict';
 if(new URLSearchParams(location.search).get('surface')!=='page')return;
 const get=id=>document.getElementById(id);
 function snapshot(){return {musicEnabled:get('music-toggle').getAttribute('aria-pressed')==='true',soundEnabled:get('sound-toggle').getAttribute('aria-pressed')!=='true',musicVolume:Number(get('music-controls').querySelector('input').value),soundVolume:Number(get('sound-volume').value),musicFailed:get('music-toggle').textContent.includes('重试'),soundFailed:get('sound-toggle').textContent.includes('不可用'),previewDisabled:get('sound-preview').disabled||window._main?.game?.state===0};}
 let last='';
 function publish(force=false){const s=snapshot(),text=JSON.stringify(s);if(force||text!==last){last=text;window.BiliMashPvZ?.audioState(s);}}
 function apply(raw){const action=BiliMashSurfaceProtocol.audioAction(raw);if(!action)return;
  const {control,value}=action;
  if(control==='music-volume'||control==='sound-volume'){const input=control==='music-volume'?get('music-controls').querySelector('input'):get('sound-volume');input.value=value;input.dispatchEvent(new Event('input'));}
  else if(control!=='state'&&(control!=='preview'||!snapshot().previewDisabled))get(control==='preview'?'sound-preview':control+'-toggle').click();
  publish(true);
 }
 const observer=new MutationObserver(()=>publish());for(const id of ['music-toggle','sound-toggle','sound-preview'])observer.observe(get(id),{attributes:true,childList:true,characterData:true,subtree:true});
 window.addEventListener('pagehide',()=>observer.disconnect(),{once:true});
 window.BiliMashAudioControls=Object.freeze({apply});
})();
