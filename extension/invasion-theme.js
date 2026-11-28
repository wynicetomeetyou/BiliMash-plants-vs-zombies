// Local raster UI. Backgrounds are optional decoration; every action remains text.
(() => {
  'use strict';
  const url = name => `url("${chrome.runtime.getURL('pvz/assets/ui/' + name + '.png')}")`;
  const stone = [
    ['topleft','left top','32px 30px'],['topright','right top','36px 30px'],
    ['bottomleft','left bottom','32px 34px'],['bottomright','right bottom','36px 34px'],
    ['topmiddle','center top','calc(100% - 68px) 30px'],['bottommiddle','center bottom','calc(100% - 68px) 34px'],
    ['centerleft','left center','32px calc(100% - 64px)'],['centerright','right center','36px calc(100% - 64px)'],
    ['centermiddle','center','calc(100% - 64px) calc(100% - 58px)']
  ].map(([name,pos,size]) => `${url('dialog_'+name)} ${pos}/${size} no-repeat`).join(',');
  const button = `background-image:${url('stone-button')};background-size:200% 100%;background-position:left center;background-repeat:no-repeat`;
  const css = `
    :host{color:#f9edbd}
    button{${button};background-color:#b7d9dc;border:0;border-radius:4px;color:#142d4b;text-shadow:0 1px #ffe7b3;font-weight:700;padding:8px 12px}
    button:hover{background-color:#efd9a3;background-position:right center}
    button:focus-visible{outline:3px solid #ffe55c;outline-offset:3px}
    .entry{width:246px;height:126px;padding:75px 16px 15px;background:${url('wood-sign')} center/contain no-repeat transparent;font-size:21px;color:#fbf0b7;text-shadow:2px 2px #312918;filter:drop-shadow(0 7px 7px #0007);box-shadow:none;transform:rotate(-2deg)}
    .entry:hover,.entry:focus-visible,.entry:active{background:${url('wood-sign')} center/contain no-repeat transparent;filter:drop-shadow(0 7px 10px #0009) brightness(1.15)}
    .native-controls{background:transparent;border:0;border-radius:0;overflow:visible;box-shadow:none;filter:drop-shadow(0 5px 7px #0008)}
    .native-setup{background:${stone},#30313f;color:#fff0bb;border:0;border-radius:15px;padding:30px}
    .native-setup>p{font-size:18px;font-weight:700}
    .native-setup .card-picker{color:#fff0bb}.native-setup .picker-notice,.native-setup .picker-meta small{color:#e1d6b1}
    .native-setup .picker-row{border-color:#6c6a76}.native-setup .picker-toolbar .secondary,.native-setup .picker-row button{${button};background-color:#b7d9dc;color:#142d4b}
    .card-select-target{border-color:#d3c447!important}.card-select-target span{background:#594b24!important;color:#fff1aa!important}
    .card-selection-mark{border-color:#c2ce57!important}.card-selection-mark span{background:#5d682c!important}
    .native-bar{background:#372a20;color:#fff1bf;padding:5px 9px;gap:5px;border:2px solid #86613c;border-bottom:0;min-height:48px;border-radius:7px 7px 0 0}
    .native-bar button{padding:7px 10px;font-size:12px;min-height:32px;color:#142d4b;border:0}
    .native-bar button:last-child{color:#6d2219;border:0}
    .native-status{font-size:12px;color:#ffefb2;line-height:1.5}
    .native-engine-controls{height:126px;border-radius:0 0 12px 12px;background:transparent}
    .native-engine-controls iframe{height:126px}
    .native-guide{background:${stone},#30313f;color:#fff0bd;border:0;padding:13px 19px 12px;min-height:0;margin-bottom:5px;border-radius:16px}
    .native-guide-title{font-size:17px;line-height:24px;margin-bottom:2px;text-shadow:1px 2px #111;letter-spacing:.3px}
    .native-guide>button{top:12px;right:16px;${button};background-color:#b7d9dc;color:#142d4b;padding:5px 10px;border:0}
    .native-guide-steps{gap:10px}
    .native-guide-steps li{background:transparent;border:0;padding:0;color:#b3b0a7;font-size:13px;gap:7px}
    .native-guide-steps img{width:40px;height:40px;opacity:.55;filter:drop-shadow(1px 2px 2px #0008)}
    .native-guide-steps li[data-active=true]{background:transparent;border:0;padding:0;color:#ffed83;text-shadow:0 1px #000}
    .native-guide-steps li[data-done=true]{color:#c1e77d}
    .native-guide-hint{color:#ffbc7a;margin:3px 0 0}.native-guide.collapsed{padding:12px 19px}
    .native-coach{background:${stone},#30313f;color:#fff3b6;border:0;border-radius:16px;padding:18px 22px;width:355px;gap:13px;box-shadow:0 7px 22px #0005}
    .native-coach img{width:70px;height:75px;filter:drop-shadow(2px 4px 2px #0007)}
    .native-coach strong{font-size:21px;text-shadow:1px 2px #171720}
    .native-coach span{font-size:13px;line-height:1.6;color:#e4dfcf}
    .native-coach::after{background:#a6a2bc;width:20px;height:20px}
    .native-coach-ring{border-color:#ffdf52;box-shadow:0 0 0 3px #34281399}
    .native-coach-feedback{background:${url('seed-bank')} right center/140% 100% no-repeat #573f27;color:#fff2a7;border:2px solid #9c773c;border-radius:6px;text-shadow:1px 1px #34220e;padding:9px 13px;font-size:16px}
    @keyframes coach-focus{50%{box-shadow:0 0 0 9px #ffdf5244}}
    .native-defense-card{border:0;border-bottom:3px solid #6c8a32;border-radius:5px;overflow:visible;background:linear-gradient(0deg,#172009a6,transparent 48%)}
    .native-defense-card::after{content:"";position:absolute;bottom:-9px;left:-3px;right:-3px;height:32px;background:${url('grass')} center bottom/auto 32px repeat-x;pointer-events:none;opacity:.9}
    .native-card-state{top:5px;left:5px;max-width:calc(100% - 10px);background:#3c3b26ee;border:1px solid #a6a05d;color:#ffefb4;border-radius:3px;padding:4px 8px;font-size:12px;line-height:1.4;letter-spacing:.4px}
    .native-defense-card[data-danger=true]{border-color:#d9582e;box-shadow:inset 0 0 25px #dc5d2855}
    .native-defense-card[data-danger=true] .native-card-state{background:#7c2920;color:#ffe29b;border-color:#f2a05b}
    .native-defense-card[data-guide-target=true]{border:0;border-bottom:3px solid #ffe364;box-shadow:0 0 0 2px #ffe36499}
    .native-defense-card[data-state=lost]{border:0;border-bottom:3px solid #8a6860;background:#1c1b2099;box-shadow:inset 0 0 35px #0008}
    .native-defense-card[data-state=lost]::after{filter:grayscale(1)}
    .native-defense-card[data-state=lost] .native-card-state{background:#59352e;color:#ffe5ab;border-color:#947664}
    .native-defense-card[data-state=saved]{box-shadow:inset 0 0 25px #9cc93e55;border-color:#b9e264}
    .native-slot{height:max(28px,calc(90 * var(--unit)));border:1px dashed #e9da80;border-radius:3px;background:#9d923a66;color:#fff2a1;bottom:12px;font-size:21px;z-index:3;text-shadow:0 1px #291f0d}
    .native-slot:hover{background:#e9d95b99}.native-slot[data-guide=true]{background:#cab746aa;border-color:#ffe979;box-shadow:0 0 0 2px #fff0ab}
    .native-edge{position:fixed;z-index:3;bottom:-5px;width:280px;height:78px;pointer-events:none;background:${url('leaves')} bottom left/contain no-repeat;filter:drop-shadow(0 -2px 3px #0007)}
    .native-edge.left{left:-5px}.native-edge.right{right:-8px;transform:scaleX(-1)}
    .native-outcome{position:fixed;z-index:8;left:50%;top:25%;transform:translateX(-50%);width:440px;max-width:calc(100vw - 30px);padding:34px 28px 26px;background:${stone},#30313f;border-radius:16px;color:#fff0b3;text-align:center;pointer-events:none;filter:drop-shadow(0 10px 18px #0009)}
    .native-outcome strong{font-size:30px;display:block;text-shadow:2px 2px #19131c}.native-outcome p{font-size:15px;line-height:1.8;margin-top:12px;color:#e4dfcb}
    .native-outcome img{height:86px;width:100px;object-fit:contain;display:block;margin:0 auto 10px}
    .native-sun img{filter:drop-shadow(0 0 8px #ffdf42)}
    .native-sun{width:56px;height:56px;z-index:9;pointer-events:auto;padding:0;margin:0;border:0;background:transparent!important;cursor:pointer;touch-action:manipulation}
    .native-sun img{width:56px;height:56px;pointer-events:none}
    .native-sun span{right:-6px;top:36px;background:#f9e8a8;color:#4c3710;font:bold 12px/17px Arial;padding:0 4px;pointer-events:none}
    .native-sun:hover img{filter:drop-shadow(0 0 10px #ffdf42) brightness(1.12)}
    .native-sun:disabled{opacity:1;cursor:default;pointer-events:auto}
    /* The page is a courtyard; the dock is its seed tray, not a separate board. */
    .game{width:min(1040px,calc(100vw - 32px))}
    .native-controls{filter:drop-shadow(0 6px 10px #16270e99)}
    .native-bar{flex-wrap:wrap;gap:5px;padding:7px 10px;background:#4e3825;border:0;border-radius:0}
    .native-status{flex-basis:100%;color:#f5e7b6;font-size:12px;line-height:19px}
    .native-bar button{flex:1;min-height:30px;font-size:12px;padding:5px 9px}
    .native-bar button:last-child{color:#782517}
    .yard-toolbar{display:flex;align-items:center;gap:7px;padding:9px 12px;background:${url('seed-bank')} right center/100% 100% no-repeat #5b432b;border:2px solid #a68b52;border-bottom:0;border-radius:12px 12px 0 0;min-height:58px;pointer-events:auto}
    .yard-toolbar>button{min-width:66px;min-height:36px;font-size:14px;padding:7px 12px}
    .yard-toolbar>button[aria-pressed=true],.yard-toolbar>button[aria-expanded=true]{outline:3px solid #ffd65b;outline-offset:0;filter:brightness(1.12)}
    .yard-progress{flex:1;min-width:0;color:#ffefbe;text-shadow:1px 1px #281c0e;font-size:13px;font-weight:700}
    .yard-progress span{display:block;margin-bottom:3px}
    .yard-progress progress{display:block;width:100%;height:13px;accent-color:#b9d058;border-radius:6px;overflow:hidden;border:1px solid #c1a65f;background:#15334c}
    .yard-progress progress::-webkit-progress-bar{background:#15334c}.yard-progress progress::-webkit-progress-value{background:#b9d058}
    .yard-panel{position:absolute;bottom:calc(100% + 10px);right:0;width:min(600px,100%);max-height:min(48vh,480px);overflow:auto;padding:24px;background:${stone},#30313f;color:#fff0bd;border-radius:16px;box-shadow:0 8px 30px #0008;pointer-events:auto;z-index:12;overscroll-behavior:contain}
    .yard-panel-title{display:block;font-size:20px;padding-right:70px;margin:0 0 15px}
    .yard-panel-close{position:absolute;right:22px;top:18px}
    .yard-panel-body>p{font-size:13px;line-height:1.7;margin:6px 0 14px;color:#e7dab9}
    .yard-target{width:100%;display:flex;align-items:center;gap:10px;text-align:left;margin:6px 0;padding:10px 12px;background:${url('stone-button')} left center/200% 100% no-repeat #d3bf92;color:#342b19;min-height:52px}
    .yard-target>b{font-size:22px;min-width:24px;color:#5d481d}.yard-target>span{flex:1;min-width:0;overflow:hidden;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;font-size:13px}.yard-target>small{font-size:11px;white-space:nowrap}
    .yard-target[data-danger=true]{outline:2px solid #dc733d}
    .yard-plant{display:flex;align-items:center;gap:18px;padding:12px 0;border-top:1px solid #86765c}
    .yard-plant img{width:90px;height:90px;object-fit:contain;flex-shrink:0;filter:drop-shadow(2px 4px 2px #0005)}
    .yard-plant strong,.yard-plant span{display:block}.yard-plant strong{font-size:20px;color:#f6dc84}.yard-plant span{font-size:13px;margin:3px 0 6px;color:#e3d0a4}.yard-plant p{font-size:13px;line-height:1.7}
    .yard-wave-art{position:fixed;left:50%;top:19%;transform:translateX(-50%);width:min(650px,80vw);height:auto;object-fit:contain;pointer-events:none;z-index:7;filter:drop-shadow(2px 4px 4px #0007)}
    .native-defense-card{border-radius:8px;box-shadow:inset 0 0 0 2px #a2a256aa,0 0 0 2px #473e2077}
    .native-card-state{background:${url('stone-button')} left center/200% 100% no-repeat #91bcca;color:#173950;text-shadow:0 1px #fff1c1;border:0;padding:5px 9px;font-size:12px}
    .native-defense-card[data-danger=true]{box-shadow:inset 0 0 0 3px #dc7b3d,inset 0 0 24px #ce5a2e66}
    .native-defense-card[data-state=lost]{background:#493c26 url("${chrome.runtime.getURL('pvz/assets/background1.jpg')}") center/400% auto no-repeat;filter:saturate(.45);border:3px solid #7d5530;box-shadow:inset 0 0 35px #211509bb}
    .native-slot[data-tool=shovel]{background:#9a4024de;border:2px solid #ffe3a5;color:#fff0cd;font-size:15px;opacity:1}
    .native-outcome[data-state=lost] img{width:min(340px,100%);height:120px;object-fit:contain}
    .native-outcome{top:18%;max-height:50vh;overflow:auto}
    @media(max-width:700px){.yard-toolbar{flex-wrap:wrap;padding:7px;gap:5px}.yard-progress{flex-basis:100%;font-size:11px}.yard-toolbar>button{flex:1;min-height:30px;font-size:12px;padding:5px}.native-bar button{font-size:10px;padding:4px;min-height:28px}.native-status{font-size:10px;line-height:15px}.yard-panel{padding:20px;max-height:40vh}.yard-plant img{width:64px;height:70px}.yard-plant strong{font-size:16px}}
    @media(max-width:1000px){.native-edge{width:170px;height:53px}.native-guide-title{font-size:15px}}
    @media(max-width:700px){.native-guide-steps li{font-size:10px;gap:2px}.native-guide-steps img{width:30px;height:30px}.native-guide{padding:14px}.native-guide-title{font-size:13px}.native-edge{display:none}}
    .yard-panel{max-height:min(48vh,480px,max(100px,calc(100vh - var(--yard-dock-height,360px) - 36px)))}
    @media(max-height:650px){.game{width:min(800px,calc(100vw - 32px))}.native-guide{padding:8px 14px}.native-guide-title{font-size:13px;line-height:22px;margin:0}.native-guide-steps{display:none}.native-guide>button{top:7px}.native-guide.collapsed{padding:8px 14px}}
    @media(prefers-reduced-motion:reduce){.native-coach-ring,.native-coach-ghost{animation:none}}
  `;
  const compact = `
    .native-card-roll{position:fixed;z-index:3;pointer-events:none;border-radius:50% / 36%;border:2px solid #385e1a;background:linear-gradient(0deg,#29340dcc,transparent 45%,#c4dc76aa 67%,#14240888),url("${chrome.runtime.getURL('pvz/assets/background1.jpg')}") 40% 55%/800px auto;box-shadow:0 8px 9px #141c1099,inset 0 3px 2px #b1c66e88,inset 0 -7px 5px #293318aa}
    .native-card-roll::after{content:"";position:absolute;left:-2px;right:-2px;top:-5px;height:16px;background:${url('grass')} center bottom/auto 19px repeat-x}
    .native-card-roll::before{content:"";position:absolute;right:-4px;top:6%;height:88%;width:15px;border-radius:50%;border:2px solid #486526;background:radial-gradient(ellipse,#4b341e 0 18%,#a18449 22% 35%,#49391f 42% 54%,#7a793b 62%);box-shadow:1px 2px 2px #19240c88}
    .native-defense-card[data-state=lost]{background:transparent;filter:none;box-shadow:none;border:0}
    .native-defense-card[data-state=lost]::after{display:none}
    .native-defense-card[data-state=lost] .native-card-state{background:${url('stone-button')} left center/200% 100% no-repeat #91bcca;color:#173950;padding:4px 7px}
    .native-defense-card[data-state=lost][data-rolling=true] .native-card-state{visibility:hidden}
    .yard-action-notice{position:absolute;bottom:calc(100% + 8px);right:0;width:min(410px,100%);box-sizing:border-box;padding:12px 16px;margin:0;background:${stone},#30313f;color:#fff0bd;font-size:13px;line-height:1.7;border-radius:9px;z-index:13;pointer-events:none}
    .yard-recycle-card,.yard-recycled-card{position:fixed;box-sizing:border-box;z-index:3;border:3px dashed #e8c65c;border-radius:8px;display:flex;flex-direction:column;justify-content:center;align-items:center;gap:10px;text-align:center;font:14px/1.5 Arial;color:#fff4bc;background:#2e3619cf;padding:18px;pointer-events:auto;cursor:pointer;overflow:hidden}
    .yard-recycle-card:hover,.yard-recycle-card:focus-visible{background:#596823e8;outline:3px solid #ffe088;outline-offset:-6px}
    .yard-recycle-card strong{font-size:18px}.yard-recycle-card span{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
    .yard-recycled-card{pointer-events:none;cursor:default;border:0;background:none;justify-content:flex-end;padding:8px;color:#f3d68a;font-size:12px}
    .yard-recycled-card>span{background:${url('stone-button')} left center/200% 100% no-repeat #91bcca;color:#173950;padding:6px 12px;border-radius:4px}
    .yard-rescue{position:absolute;left:50%;bottom:12px;transform:translateX(-50%);z-index:5;pointer-events:auto;white-space:nowrap;padding:6px 10px;background:${url('stone-button')} left center/200% 100% no-repeat #91bcca;color:#173950;font-size:12px;border:0;cursor:pointer}
    .yard-rescue:disabled{opacity:.65;cursor:default}
    .game{width:min(900px,calc(100vw - 32px))}
    .native-controls{position:relative}
    .native-engine-controls,.native-engine-controls iframe{height:88px}
    .yard-toolbar{min-height:0;height:32px;box-sizing:border-box;padding:2px 7px;gap:7px;border-radius:7px 7px 0 0;flex-wrap:nowrap}
    .yard-toolbar>button{flex:0 0 auto;min-width:44px;min-height:24px;height:24px;padding:2px 9px;font-size:12px}
    .yard-progress{font-size:12px;flex:1;min-width:0}
    .yard-progress span{margin:0;line-height:17px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
    .yard-progress progress{height:4px;border:0}
    .native-bar{position:absolute;bottom:calc(100% + 7px);right:0;width:min(340px,100%);box-sizing:border-box;padding:12px;display:grid;grid-template-columns:1fr 1fr;gap:7px;border:2px solid #678ea8;border-radius:9px;background:#20435c;z-index:14;box-shadow:0 7px 22px #0006}
    .native-bar[hidden]{display:none}
    .native-bar .native-status{grid-column:1/-1;font-size:12px;line-height:18px}
    .native-bar button{min-height:32px;padding:5px 8px;font-size:12px}
    .native-guide{position:absolute;bottom:calc(100% + 8px);left:0;width:min(420px,100%);box-sizing:border-box;z-index:11;margin:0;padding:14px 18px}
    .native-guide.collapsed{display:none}
    .native-guide.collapsed:has(.native-guide-hint:not([hidden])){display:block;padding:12px 18px;width:min(420px,100%)}
    .native-guide.collapsed .native-guide-title,.native-guide.collapsed>button{display:none}
    .native-guide-title{font-size:15px;padding-right:80px;line-height:23px}
    .native-guide-steps{display:none}
    .native-guide-body{font-size:12px;line-height:18px;margin:3px 0}
    .native-guide>button{top:12px;right:12px;font-size:11px;padding:4px 7px}
    .native-sun span:empty{display:none}
    .native-coach{width:300px;padding:14px 18px;gap:8px}
    .native-coach strong{font-size:17px}.native-coach img{width:48px;height:55px}
    @media(max-width:700px){.yard-toolbar{height:32px;gap:4px;padding:2px 5px}.yard-progress{flex-basis:auto;font-size:10px}.yard-toolbar>button{min-width:38px;padding:2px 6px;font-size:11px}.native-bar button{font-size:12px}}
    @media(max-height:650px){.game{width:min(800px,calc(100vw - 32px))}}
  `;
  const blastCss = `
    .yard-bomb-aim{position:fixed;inset:0;z-index:10;pointer-events:auto;cursor:crosshair;touch-action:pan-y}
    .yard-bomb-range{position:fixed;box-sizing:border-box;width:300px;height:300px;transform:translate(-50%,-50%);border:2px dashed #ffcb58;border-radius:50%;background:#e75c1422;pointer-events:none;box-shadow:inset 0 0 35px #e45a1133}
    .yard-bomb-range[data-valid=false]{border-color:#aaa;background:#5552}
    .yard-bomb-range img{position:absolute;width:80px;height:80px;object-fit:contain;left:calc(50% - 40px);top:calc(50% - 40px);filter:drop-shadow(0 4px 3px #0008)}
    .yard-bomb-range span{position:absolute;left:50%;top:75%;transform:translateX(-50%);white-space:nowrap;padding:6px 10px;border-radius:5px;background:#372515;color:#ffe7a0;font:bold 13px/18px 'Microsoft YaHei',sans-serif}
    .yard-bomb-targets i{position:fixed;box-sizing:border-box;border:3px solid #ff914a;border-radius:5px;background:#ff812333;pointer-events:none;box-shadow:0 0 12px #ff9e3c88}
    .yard-page-cherry{position:fixed;transform:translate(-50%,-50%);z-index:11;object-fit:contain;pointer-events:none;filter:drop-shadow(0 6px 4px #0008)}
    .yard-bomb-tool[aria-pressed=true]{box-shadow:inset 0 0 0 2px #f5bf39;filter:brightness(1.18)}
  `;
  const iconDock = `
    .yard-toolbar{height:32px;padding:2px 8px;gap:6px;align-items:center;background:linear-gradient(#78502e,#55321d);box-shadow:inset 0 1px #d6ad69}
    .yard-toolbar .yard-icon-button{position:relative;display:inline-flex;align-items:center;justify-content:center;gap:3px;flex:0 0 auto;min-width:36px;width:auto;height:28px;min-height:28px;padding:3px 8px}
    .yard-icon{width:21px;height:21px;object-fit:contain;vertical-align:middle}
    .yard-icon-button:not(.icon-ready) .yard-icon{display:none}
    .yard-icon-button.icon-ready .yard-icon-fallback{display:none}
    .yard-icon-fallback{font:600 11px/14px 'Microsoft YaHei',sans-serif;white-space:nowrap}
    .yard-tool-count{font:bold 11px/14px Arial;color:#49331d;font-variant-numeric:tabular-nums}
    .yard-toolbar button:focus-visible{outline:3px solid #fff197;outline-offset:2px}
    .yard-toolbar .yard-icon-button:focus-visible::after{content:attr(title);position:absolute;bottom:calc(100% + 9px);right:0;padding:6px 9px;min-width:140px;max-width:230px;width:max-content;white-space:normal;background:#352719;color:#ffedbb;border:1px solid #b99b62;border-radius:4px;font:12px/18px 'Microsoft YaHei',sans-serif;z-index:22;pointer-events:none}
    .yard-toolbar .yard-progress{min-width:130px;padding-right:12px}
    .yard-stats{display:flex;align-items:center;gap:18px;height:21px}
    .yard-progress .yard-stat{display:inline-flex;align-items:center;gap:5px;height:21px;overflow:visible;color:#ffedb8;white-space:nowrap;font:600 13px Arial}
    .yard-stat .yard-icon{width:17px;height:17px;filter:brightness(0) saturate(100%) invert(87%) sepia(33%) saturate(446%) hue-rotate(349deg) brightness(105%)}
    .yard-stat b{font:inherit;font-variant-numeric:tabular-nums}
    .yard-stat.icon-missing::before{content:attr(data-label);font-size:10px}
    .yard-toolbar progress{height:3px;margin-top:2px}
    .native-guide[data-coached=true]:not(.collapsed){width:auto;max-width:180px;padding:0;background:none;border:0;box-shadow:none}
    .native-guide[data-coached=true] .native-guide-title,.native-guide[data-coached=true] .native-guide-body{display:none}
    .native-guide[data-coached=true] .native-guide-hint:not([hidden]){background:#372a19;color:#ffe8ad;border-radius:5px;padding:7px 10px}
    .native-guide[data-coached=true] button{position:relative;top:auto;right:auto;font-size:11px;min-height:26px;padding:3px 10px}
    .native-coach{width:255px;padding:10px 13px;gap:8px}
    .native-coach strong{font-size:16px;line-height:1.4}
    .native-coach span{font-size:12px;line-height:1.4}
    .native-coach img{width:40px;height:46px}
    .yard-action-notice{width:auto;max-width:310px;padding:8px 12px;font-size:12px;line-height:1.5}
    .yard-audio-panel{position:absolute;right:0;bottom:calc(100% + 9px);z-index:16;width:320px;max-width:100%;box-sizing:border-box;padding:14px;background:#20435c;border:2px solid #678ea8;border-radius:8px;color:#ffebbc;pointer-events:auto;box-shadow:0 6px 22px #0005}
    .yard-audio-panel>strong{font-size:16px;line-height:28px}.yard-audio-panel>button[aria-label]{float:right;padding:4px 8px;font-size:12px;min-height:26px}
    .yard-audio-row{display:flex;align-items:center;gap:8px;margin:12px 0;font-size:12px}
    .yard-audio-row button{width:84px;flex-shrink:0;padding:5px 7px;font-size:12px;min-height:28px}
    .yard-audio-row input{min-width:0;flex:1;width:100px;accent-color:#c5c466}.yard-audio-row output{width:34px;text-align:right;font-variant-numeric:tabular-nums}
    .yard-audio-panel #sound-preview{font-size:12px;padding:5px 10px}.yard-audio-panel p{font-size:12px;line-height:1.6;margin-top:8px;color:#ffe08e}
    @media(max-width:800px){.yard-stats{gap:10px}.yard-toolbar .yard-progress{padding-right:0}.yard-toolbar{gap:4px}}
  `;
  globalThis.BiliMashInvasionTheme = Object.freeze({ css:css+compact+blastCss+iconDock });
})();
