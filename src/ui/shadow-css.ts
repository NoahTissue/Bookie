import { HUE_CSS } from '../features/themes/hues';
import { SHADOW_BASE_CSS, PALETTE_CSS } from './palette-css';

/**
 * Type and ink go on each top-level surface, not on :host: the host's inline all:initial
 * (which keeps the LMS's styles out) also outranks every :host rule.
 *
 * Styles for every injected Shadow root. Basecoat class names (btn, card, badge, input,
 * tabs, kbd) re-implemented in plain CSS over DESIGN.md tokens. Spacing is px because the
 * host page owns the root font size.
 *
 * DESIGN.md in short: hairlines instead of boxes, no vertical color bars, courses are a dot
 * plus a muted code, and the accent is only for primary buttons, the active tab, focus and today.
 * Row actions stay quiet until the row is hovered or focused (always shown on touch), and only
 * the row that was just checked off bounces. The panel is rebuilt on change, so the ring's arc
 * animates from where it was (--from).
 */
export const SHADOW_CSS = `
${SHADOW_BASE_CSS}
${HUE_CSS}
.sr-only{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}
.muted{color:var(--bk-muted)}.danger{color:var(--bk-danger)}.success{color:var(--bk-success)}
.row{display:flex;align-items:center;gap:var(--bk-s2)}.grow{flex:1;min-width:0}
.stack{display:flex;flex-direction:column;gap:var(--bk-s3)}
h2,h3,h4{margin:0;font-weight:600;letter-spacing:0}
h2{font-size:16px}h3{font-size:14px}
.title{font-size:20px;font-weight:600;letter-spacing:-.3px}
.big{font-size:28px;font-weight:600;letter-spacing:-.3px;font-variant-numeric:tabular-nums;line-height:1.1}
.small{font-size:13px}

.btn{display:inline-flex;align-items:center;justify-content:center;gap:6px;height:38px;padding:0 var(--bk-s4);
border-radius:calc(var(--bk-radius) + 2px);border:1px solid transparent;background:transparent;cursor:pointer;font-weight:550;
font-size:14px;white-space:nowrap;text-decoration:none!important;transition:background var(--bk-t),border-color var(--bk-t),color var(--bk-t),transform 300ms var(--bk-bounce)}
.btn:disabled{opacity:.5;cursor:not-allowed}
.btn-primary{background:var(--bk-accent);color:var(--bk-accent-text)}
.btn-primary:hover:not(:disabled){filter:brightness(1.06)}
.btn:active:not(:disabled){transform:scale(.94);transition-duration:80ms}
.btn-outline{background:var(--bk-surface-2)}
.btn-outline:hover,.btn-ghost:hover{background:var(--bk-surface-2)}
.btn-ghost{color:var(--bk-muted)}.btn-ghost:hover{color:var(--bk-text)}
.btn-sm{height:32px;padding:0 var(--bk-s3);font-size:13px}
.btn-icon{width:36px;height:36px;padding:0}.btn-sm.btn-icon{width:32px;height:32px}
.btn[aria-pressed="true"]{background:var(--bk-surface-2);color:var(--bk-text)}

.input,.textarea,.select{width:100%;height:38px;padding:0 var(--bk-s3);border-radius:var(--bk-radius);border:1px solid var(--bk-border);
background:var(--bk-surface);color:var(--bk-text);font-size:14px;transition:border-color var(--bk-t)}
.textarea{height:auto;min-height:160px;padding:var(--bk-s3);resize:vertical;line-height:1.55;font-family:var(--bk-font)}
.input:focus,.textarea:focus,.select:focus{outline:none;border-color:var(--bk-accent);box-shadow:0 0 0 3px var(--bk-accent-soft)}
.input::placeholder,.textarea::placeholder,.quick input::placeholder{color:var(--bk-muted)}
.input-sm{height:32px;font-size:13px;padding:0 var(--bk-s2)}
input[type="checkbox"].check{appearance:none;width:20px;height:20px;flex:none;margin:0;border:1.75px solid color-mix(in srgb,var(--bk-muted) 75%,var(--bk-surface));border-radius:50%;
display:grid;place-items:center;cursor:pointer;transition:background var(--bk-t),border-color var(--bk-t),transform var(--bk-t)}
input[type="checkbox"].check:hover{border-color:var(--bk-text)}input[type="checkbox"].check:active{transform:scale(.88)}
input[type="checkbox"].check:checked{background:var(--bk-accent);border-color:var(--bk-accent)}
input[type="checkbox"].check:checked::after{content:"";width:9px;height:4px;animation:bk-tick 260ms var(--bk-bounce);border:2px solid var(--bk-surface);border-top:0;border-right:0;
transform:translateY(-1px) rotate(-45deg)}
[data-just] input.check:checked{animation:bk-check 360ms var(--bk-bounce)}
@keyframes bk-check{0%{transform:scale(.7)}60%{transform:scale(1.22)}}
@keyframes bk-tick{from{opacity:0;scale:.3}}
.task[data-just="true"]{animation:bk-done 700ms var(--ease-3)}
@keyframes bk-done{0%{background:var(--bk-accent-soft)}100%{background:transparent}}
input[type="range"]{width:100%;accent-color:var(--bk-accent)}
label.label{font-size:13px;font-weight:500;color:var(--bk-muted)}
.field{display:flex;flex-direction:column;gap:var(--bk-s1)}

.card{background:var(--bk-surface);border:0;border-radius:var(--bk-card-radius);padding:var(--bk-s4)}
.card.stack{gap:var(--bk-s3)}
.badge{display:inline-flex;align-items:center;gap:4px;height:22px;padding:0 9px;border-radius:var(--radius-round);font-size:12px;font-weight:500;
background:var(--bk-surface-2);color:var(--bk-text);white-space:nowrap;font-variant-numeric:tabular-nums}

.course-tag{display:inline-flex;align-items:center;gap:6px;min-width:0;max-width:180px}


/* Segmented controls: a raised thumb springs to the chosen option. */
.seg,.seg-mini{position:relative;display:grid;grid-template-columns:repeat(var(--n,4),minmax(0,1fr));padding:4px;border-radius:16px;
background:color-mix(in srgb,var(--bk-text) 7%,var(--bk-bg))}
.seg::before,.seg-mini::before{content:"";position:absolute;top:4px;bottom:4px;left:4px;width:calc((100% - 8px)/var(--n,4));border-radius:12px;
background:var(--bk-surface);box-shadow:0 1px 2px rgba(0,0,0,.1),0 4px 12px -4px rgba(0,0,0,.2);transform:translateX(calc(var(--i,0)*100%));
transition:transform 520ms var(--bk-spring),opacity .2s}
.seg button,.seg-mini button{position:relative;display:flex;align-items:center;justify-content:center;gap:6px;min-width:0;border:0;background:none;
color:var(--bk-muted);font-weight:600;cursor:pointer;transition:color .2s,transform 300ms var(--bk-bounce)}
.seg button{flex-direction:column;gap:3px;height:54px;border-radius:12px;font-size:12px}
.seg button:hover,.seg-mini button:hover,.seg [aria-selected="true"],.seg-mini [aria-pressed="true"]{color:var(--bk-text)}
.seg button:not([aria-selected="true"]) .bk-icon{color:inherit}
.seg button:active,.seg-mini button:active{transform:scale(.9);transition-duration:90ms}
.seg [aria-selected="true"] .bk-i{animation:bk-hop 420ms var(--bk-bounce)}
@keyframes bk-hop{40%{transform:translateY(-3px) scale(1.12)}}
.seg-mini{padding:3px;border-radius:11px}.seg-mini::before{top:3px;bottom:3px;left:3px;width:calc((100% - 6px)/var(--n,4));border-radius:8px}
.seg-mini[data-none]::before{opacity:0}
.seg-mini button{height:30px;padding:0 6px;border-radius:8px;font-size:13px;white-space:nowrap}
.seg-lg{border-radius:13px}.seg-lg button{height:40px;font-size:14px}.seg-lg::before{border-radius:10px}
/* iOS-style switches in grouped lists. */
.group{background:var(--bk-surface);border:0;border-radius:16px;overflow:hidden}
.group>*+*{border-top:1px solid var(--bk-border)}
.sw-row,.lay-row{display:flex;align-items:center;justify-content:space-between;gap:12px;min-height:50px;padding:7px 14px;font-size:14px}
.sw-row{cursor:pointer}.lay-row .seg-mini{flex:0 1 210px}
.lay-row .select{width:min(64%,180px)}
.sw-hint{display:block;font-size:12px;color:var(--bk-muted)}
.sw{position:relative;flex:none;width:48px;height:29px;padding:0;border:0;border-radius:99px;cursor:pointer;
background:color-mix(in srgb,var(--bk-text) 20%,var(--bk-surface));transition:background .25s}
.sw::after{content:"";position:absolute;top:3px;left:3px;width:23px;height:23px;border-radius:99px;background:#fff;
box-shadow:0 2px 5px rgba(0,0,0,.28);transition:transform 480ms var(--bk-spring),width 200ms var(--ease-3)}
.sw[aria-checked="true"]{background:var(--bk-accent)}
.sw[aria-checked="true"]::after{transform:translateX(19px)}
.sw:active::after{width:28px}.sw[aria-checked="true"]:active::after{transform:translateX(14px)}
.eyebrow{margin:0 0 8px 4px;font-size:12.5px;font-weight:650;color:var(--bk-muted)}
/* Theme picker. */
.now{display:flex;align-items:center;gap:8px;min-height:36px;padding:0 2px 0 4px;margin-top:-6px}
.tiles{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px 10px}
.tile{display:flex;flex-direction:column;gap:6px;min-width:0;padding:0;border:0;background:none;color:var(--bk-muted);cursor:pointer;text-align:left}
.tile-preview{display:block;border-radius:6px;transition:transform 240ms cubic-bezier(.3,1.35,.55,1),box-shadow 160ms var(--ease-3)}
.tile:hover .tile-preview{transform:translateY(-2px)}
.tile:active .tile-preview{transform:scale(.95);transition-duration:80ms}
.tile[aria-pressed="true"] .tile-preview{box-shadow:0 0 0 2px var(--bk-bg),0 0 0 4px var(--bk-accent)}
.tile-caption{display:flex;align-items:center;justify-content:space-between;gap:4px;padding:0 2px;font-size:12px;font-weight:550}
.tile-check{display:none;place-items:center;flex:none;width:16px;height:16px;border-radius:50%;
background:var(--bk-accent);color:var(--bk-accent-text)}
.tile[aria-pressed="true"] .tile-check{display:grid;animation:bk-check 260ms cubic-bezier(.3,1.35,.55,1) both}
@keyframes bk-check{from{opacity:0;transform:scale(.5)}}
.tile[aria-pressed="true"]{color:var(--bk-text)}
/* More: big, friendly tiles. */
.more-grid{display:grid;grid-template-columns:1fr 1fr;gap:10px}
.more-tile{display:flex;flex-direction:column;align-items:flex-start;min-height:112px;padding:14px;border:0;border-radius:18px;
background:var(--bk-surface);color:var(--bk-text);text-align:left;cursor:pointer;transition:transform 350ms var(--bk-bounce),box-shadow 200ms}
.more-tile:hover{transform:translateY(-2px);box-shadow:0 12px 26px -16px rgba(0,0,0,.4)}
.more-tile:active{transform:scale(.95);transition-duration:90ms}
.more-ic{display:grid;place-items:center;width:40px;height:40px;margin-bottom:auto;border-radius:12px;background:color-mix(in srgb,var(--f) 15%,var(--bk-surface))}
.more-t{display:flex;align-items:center;gap:4px;margin-top:14px;font-size:14.5px;font-weight:650}.more-t .bk-i{color:var(--bk-muted)}
.more-s{font-size:12.5px;color:var(--bk-muted)}
.sub-head{display:flex;align-items:center;gap:6px;margin:-6px 0 14px -8px}.sub-head h2{font-size:17px}
.subview .back{padding:0 10px 0 4px;color:var(--bk-accent)}
.empty{padding:var(--bk-s5) var(--bk-s4);text-align:center;color:var(--bk-muted)}
.empty p{margin:var(--bk-s2) auto 0;max-width:32ch}
.ungraded summary{display:flex;align-items:center;min-height:38px;cursor:pointer;font-weight:600;font-size:13px;color:var(--bk-muted)}
.ungraded summary::before{content:"▸";width:16px}.ungraded[open] summary::before{content:"▾"}
.bk-ring{position:relative;display:inline-flex;flex:none}
.bk-ring-anim{animation:bk-arc 600ms var(--ease-3)}
@keyframes bk-arc{from{stroke-dashoffset:var(--from)}}
.bk-sparkle{position:absolute;inset:0;pointer-events:none}
.bk-sparkle i{position:absolute;left:calc(50% - 2px);top:calc(50% - 2px);width:4px;height:4px;border-radius:50%;background:var(--bk-highlight);opacity:0;
animation:bk-spark 700ms cubic-bezier(.2,.7,.3,1) 250ms both}
.bk-sparkle i:nth-child(1){--a:0deg}.bk-sparkle i:nth-child(2){--a:60deg}.bk-sparkle i:nth-child(3){--a:120deg}
.bk-sparkle i:nth-child(4){--a:180deg}.bk-sparkle i:nth-child(5){--a:240deg}.bk-sparkle i:nth-child(6){--a:300deg}
@keyframes bk-spark{0%{opacity:0;transform:rotate(var(--a)) translateY(-16px)}35%{opacity:1}
100%{opacity:0;transform:rotate(var(--a)) translateY(-30px) scale(.6)}}
.bk-spark{color:var(--bk-muted);flex:none}.bk-spark-up{color:var(--bk-success)}.bk-spark-down{color:var(--bk-danger)}

.launcher{position:fixed;right:20px;bottom:20px;width:58px;height:48px;padding:0;display:inline-flex;align-items:center;justify-content:center;gap:8px;
border:1px solid var(--bk-accent);border-radius:999px;background:var(--bk-accent);color:var(--bk-accent-text);box-shadow:0 10px 30px -8px rgba(0,0,0,.4);
font:700 14px/1 "Bookie Parkinsans",var(--bk-font);white-space:nowrap;cursor:pointer;
transition:transform 380ms var(--bk-bounce),filter var(--bk-t);z-index:2;animation:bk-rise 600ms var(--bk-spring)}
.launcher:hover{transform:translateY(-3px) scale(1.03);filter:brightness(1.07)}
.launcher[data-blink] .bk-lid-up{animation:bk-once-up 400ms linear}.launcher[data-blink] .bk-lid-lo{animation:bk-once-lo 400ms linear}
.launcher:hover .bk-lid-up{animation:bk-blink-up 1500ms linear}.launcher:hover .bk-lid-lo{animation:bk-blink-lo 1500ms linear}
.launcher:active{transform:scale(.94);transition-duration:90ms}
.bk-launcher-eyes{display:block;flex:none;width:38px;height:22px}
.bk-launcher-eyes svg{display:block;width:100%;height:100%;overflow:visible}
.bk-launcher-count{position:absolute;top:-5px;right:-5px;display:inline-grid;place-items:center;min-width:22px;height:22px;padding:0 6px;border-radius:999px;box-shadow:0 0 0 1px var(--bk-bg);
background:var(--bk-accent-text);color:var(--bk-accent);font-size:12px;font-variant-numeric:tabular-nums}
@media (hover:hover){
  .launcher[data-visibility="hover"]{opacity:0;animation:none;transition:opacity var(--bk-t)}
  .launcher[data-visibility="hover"]::before{content:"";position:absolute;inset:0 -20px -20px 0}
  .launcher[data-visibility="hover"]:is(:hover,:focus-visible){opacity:1;transform:none}
}
@keyframes bk-rise{from{opacity:0;transform:translateY(20px) scale(.9)}}
/* Two blinks: the lids meet fast, stay shut a beat, part a little slower. */
@keyframes bk-blink-up{0%,22%,44%,68%,100%{transform:none;animation-timing-function:cubic-bezier(.5,0,.9,.6)}7%,11%,51%,55%{transform:translateY(21px);animation-timing-function:cubic-bezier(.2,.4,.4,1)}}
@keyframes bk-blink-lo{0%,22%,44%,68%,100%{transform:none;animation-timing-function:cubic-bezier(.5,0,.9,.6)}7%,11%,51%,55%{transform:translateY(-8px);animation-timing-function:cubic-bezier(.2,.4,.4,1)}}
/* One idle blink. */
@keyframes bk-once-up{0%,100%{transform:none;animation-timing-function:cubic-bezier(.5,0,.9,.6)}30%,45%{transform:translateY(21px);animation-timing-function:cubic-bezier(.2,.4,.4,1)}}
@keyframes bk-once-lo{0%,100%{transform:none;animation-timing-function:cubic-bezier(.5,0,.9,.6)}30%,45%{transform:translateY(-8px);animation-timing-function:cubic-bezier(.2,.4,.4,1)}}
@media (prefers-reduced-motion:reduce){.launcher :is(.bk-lid-up,.bk-lid-lo){animation:none!important}}
/* A floating sheet that springs in from the right. */
.drawer{position:fixed;top:10px;right:10px;bottom:10px;width:404px;max-width:calc(100% - 20px);display:flex;flex-direction:column;background:var(--bk-bg);
border:0;border-radius:22px;overflow:hidden;box-shadow:0 30px 70px -18px rgba(0,0,0,.42),0 2px 6px rgba(0,0,0,.06);
visibility:hidden;transform:translateX(calc(100% + 30px));transition:transform 360ms var(--bk-out),visibility 0s 360ms;z-index:3}
.drawer[data-open="true"]{visibility:visible;transform:none;transition:transform 620ms var(--bk-spring)}
.drawer[data-motion="none"]{transition:none}
.breath-box{animation:var(--bk-motion,none) 180ms var(--ease-3)}
.drawer-head{display:flex;align-items:center;gap:2px;padding:14px 10px 10px 18px}
.brand{font-family:"Bookie Parkinsans",var(--bk-font);font-weight:700}
.brand-lockup{display:inline-flex;align-items:flex-end;gap:6px}
.brand-eyes{display:block;flex:none;width:30px;padding-bottom:3px}
.brand-eyes svg{display:block;width:100%;height:auto}
.brand .bk-i{color:var(--bk-muted)}
.drawer-tabs{padding:0 14px 6px}
.drawer-body{flex:1;overflow:auto;padding:14px 16px 20px;display:flex;flex-direction:column;gap:var(--bk-s4);overscroll-behavior:contain}
.drawer-foot{display:flex;align-items:center;justify-content:space-between;gap:var(--bk-s2);padding:8px 14px;
border-top:1px solid var(--bk-border);color:var(--bk-muted);font-size:13px}
.foot-search{display:inline-flex;align-items:center;gap:4px;height:32px;padding:0 8px;border:0;border-radius:8px;background:none;color:var(--bk-muted);cursor:pointer}
.foot-search:hover{background:var(--bk-surface-2);color:var(--bk-text)}


.summary{display:flex;align-items:center;gap:14px;padding:2px 4px}
.sec{display:flex;flex-direction:column}
.sec-head{display:flex;align-items:center;gap:var(--bk-s2);width:100%;min-height:32px;margin:0 0 4px;padding:0 4px;border:0;
background:transparent;color:var(--bk-text);text-align:left;font-size:14px;font-weight:650}
button.sec-head{cursor:pointer}.sec-head .n{color:var(--bk-muted);font-weight:400}.sec-head .bk-i{margin-left:auto;color:var(--bk-muted)}
.quick{display:flex;align-items:center;gap:var(--bk-s3);min-height:46px;margin-bottom:8px;padding:0 14px;border:0;border-radius:14px;background:var(--bk-surface);color:var(--bk-muted);transition:box-shadow .2s}
.quick input{flex:1;min-width:0;height:40px;border:0;outline:0;background:transparent;color:var(--bk-text)}
.quick:focus-within{box-shadow:inset 0 0 0 2px var(--bk-accent)}
.task-list{display:flex;flex-direction:column;padding:0 6px;background:var(--bk-surface);border:0;border-radius:16px}
.task{display:flex;align-items:flex-start;gap:var(--bk-s3);min-height:48px;padding:12px 6px;border-bottom:1px solid var(--bk-border);border-radius:10px;transition:background var(--bk-t)}
.task:last-child{border-bottom:0}.task:hover{background:color-mix(in srgb,var(--bk-surface-2) 60%,transparent)}
.task .check{margin-top:1px}
.task-actions{display:flex;margin:-5px 0;opacity:0;transition:opacity var(--bk-t)}
.task:hover .task-actions,.task:focus-within .task-actions{opacity:1}
@media (hover:none){.task-actions{opacity:1}}
.task-title{color:var(--bk-text);overflow-wrap:anywhere}
.task[data-done="true"] .task-title{color:var(--bk-muted);text-decoration:line-through}
.task-meta{display:flex;flex-wrap:wrap;align-items:center;gap:4px 10px;margin-top:2px;font-size:12px;color:var(--bk-muted)}
.subtasks{margin:6px 0 0;padding:0;list-style:none;display:flex;flex-direction:column;gap:4px}
.subtasks li{display:flex;align-items:center;gap:var(--bk-s2);min-height:32px;font-size:13px}
.task-list :focus-visible,.cat :focus-visible{outline-offset:-2px}
.day-head{display:flex;justify-content:space-between;margin:var(--bk-s3) 0 0;padding:0 4px;font-size:12px;font-weight:600;color:var(--bk-muted)}

.course-row{display:grid;grid-template-columns:minmax(0,1fr) auto auto;align-items:center;gap:var(--bk-s3);width:100%;min-height:54px;color:var(--bk-text);
padding:10px 8px;transition:transform 300ms var(--bk-bounce);border:0;border-bottom:1px solid var(--bk-border);background:transparent;text-align:left;cursor:pointer}
.course-row:last-child{border-bottom:0}.course-row:hover{background:color-mix(in srgb,var(--bk-surface-2) 60%,transparent)}.course-row:active{transform:scale(.98)}
.course-row .course-tag{max-width:none}
.course-head{display:flex;align-items:center;gap:var(--bk-s2);min-width:0;padding:0 4px}
.grade{font-variant-numeric:tabular-nums;font-weight:600;text-align:right}
.cat{border:0;border-radius:var(--bk-card-radius);overflow:hidden}
.cat-head{display:flex;justify-content:space-between;gap:var(--bk-s2);padding:10px var(--bk-s3);font-size:13px;font-weight:600}
.item{display:grid;grid-template-columns:minmax(0,1fr) 72px 44px;gap:var(--bk-s2);align-items:center;min-height:44px;padding:6px var(--bk-s3);border-top:1px solid var(--bk-border);font-size:13px}
.item input{height:32px;text-align:right;font-variant-numeric:tabular-nums}
.item[data-changed="true"] input{border-color:var(--bk-accent);background:var(--bk-accent-soft)}
.item[data-dropped="true"] .item-name{text-decoration:line-through;color:var(--bk-muted)}

.timer{display:flex;flex-direction:column;align-items:center;gap:var(--bk-s2);padding:var(--bk-s5) var(--bk-s4)}
.timer .clock{font-size:56px;font-weight:600;letter-spacing:-1.5px;font-variant-numeric:tabular-nums;line-height:1}
.timer[data-running="true"] .badge{animation:bk-pulse 2.4s ease-in-out infinite}
@keyframes bk-pulse{0%,100%{box-shadow:0 0 0 0 transparent}50%{box-shadow:0 0 0 6px color-mix(in srgb,var(--bk-accent) 24%,transparent)}}
.quote{font-size:14px;font-style:italic;text-align:center;color:var(--bk-muted);padding:0 var(--bk-s4);margin:0}
.player iframe{width:100%;border:0;border-radius:var(--bk-card-radius);background:var(--bk-surface-2)}

.md{line-height:1.6;overflow-wrap:anywhere}.md h2{font-size:16px;margin:12px 0 4px}.md h3,.md h4,.md h5{font-size:14px;margin:10px 0 4px}
.md p{margin:0 0 8px}.md ul,.md ol{margin:0 0 8px;padding-left:20px}.md code{background:var(--bk-surface-2);padding:1px 4px;border-radius:4px;font-size:13px}
.md pre{background:var(--bk-surface-2);padding:var(--bk-s3);border-radius:var(--bk-radius);overflow:auto}.md blockquote{margin:0 0 8px;padding:8px 12px;background:var(--bk-surface-2);border-radius:var(--bk-radius);color:var(--bk-muted)}
.md mark{background:color-mix(in srgb,var(--bk-highlight) 60%,transparent);color:inherit}.md li.task{list-style:none;margin-left:-20px}
.flash{perspective:900px;height:180px;cursor:pointer}
.flash-inner{position:relative;width:100%;height:100%;transition:transform 300ms var(--ease-3);transform-style:preserve-3d}
.flash[data-flipped="true"] .flash-inner{transform:rotateY(180deg)}
.flash-face{position:absolute;inset:0;display:grid;place-items:center;padding:var(--bk-s4);text-align:center;backface-visibility:hidden;
border:0;border-radius:var(--bk-card-radius);background:var(--bk-surface);font-size:15px;overflow:auto}
.flash-back{transform:rotateY(180deg);background:var(--bk-surface-2)}

${PALETTE_CSS}
/* Peek: Quick Look for Canvas. */
.peek-scrim{position:fixed;inset:0;z-index:6;display:grid;place-items:center;background:rgba(10,12,18,.42);backdrop-filter:blur(4px);animation:bk-fade 220ms ease}
.peek{display:flex;flex-direction:column;width:min(800px,calc(100vw / var(--bk-zoom,1) - 40px));height:calc(86vh / var(--bk-zoom,1));overflow:hidden;
background:var(--bk-surface);color:var(--bk-text);border:0;border-radius:22px;box-shadow:0 40px 90px -24px rgba(0,0,0,.55);
outline:none;animation:bk-peek 460ms var(--bk-spring)}
@keyframes bk-peek{from{opacity:0;transform:translateY(14px) scale(.94)}}
@keyframes bk-fade{from{opacity:0}}
.peek-head{display:flex;align-items:center;gap:6px;padding:14px 12px 12px 16px;border-bottom:1px solid var(--bk-border)}
.peek-head h2{font-size:17px;font-weight:650;letter-spacing:-.2px}
.peek-kind{display:grid;place-items:center;flex:none;width:40px;height:40px;margin-right:6px;border-radius:12px;color:var(--f,var(--bk-accent));background:color-mix(in srgb,var(--f,var(--bk-accent)) 14%,var(--bk-surface))}
.peek-kind[data-k="assignment"]{--f:#2F7BF6}.peek-kind[data-k="page"]{--f:#8B5CF6}.peek-kind[data-k="discussion"]{--f:#059669}
.peek-kind[data-k="file"]{--f:#EA580C}.peek-kind[data-k="quiz"]{--f:#B7791F}.peek-kind[data-k="link"],.peek-kind[data-k="tool"]{--f:#D6409F}
.peek-meta{display:flex;flex-wrap:wrap;gap:2px 14px;margin-top:2px;font-size:12.5px;color:var(--bk-muted)}
.peek-body{flex:1;overflow:auto;padding:24px 32px 32px;font-size:15px;line-height:1.65;overscroll-behavior:contain}
.peek[data-dir="next"] .peek-body>*{animation:bk-in-r 320ms var(--bk-out)}.peek[data-dir="prev"] .peek-body>*{animation:bk-in-l 320ms var(--bk-out)}
@keyframes bk-in-r{from{opacity:0;transform:translateX(26px)}}@keyframes bk-in-l{from{opacity:0;transform:translateX(-26px)}}
.peek-body img{max-width:100%;height:auto;border-radius:10px}
.peek-body table{border-collapse:collapse;max-width:100%;margin:0 0 12px}.peek-body :is(td,th){padding:6px 10px;border:1px solid var(--bk-border)}
.peek-body h1,.peek-body h2{font-size:20px;margin:18px 0 8px}.peek-body h3{font-size:16px;margin:14px 0 6px}
.peek-body a{text-decoration:underline;text-underline-offset:2px}
.peek-img{display:block;max-width:100%;max-height:calc(60vh / var(--bk-zoom,1));margin:0 auto 18px;border-radius:14px}
.peek-file{display:flex;align-items:center;gap:14px;margin-bottom:16px;padding:16px;border:0;border-radius:16px;color:var(--bk-muted)}
.peek-file strong{color:var(--bk-text)}
.peek-foot{display:flex;justify-content:center;gap:20px;padding:9px;border-top:1px solid var(--bk-border);font-size:12px;color:var(--bk-muted)}
.peek-skel i{display:block;height:14px;margin:0 0 14px;border-radius:7px;background:linear-gradient(90deg,var(--bk-surface-2) 30%,color-mix(in srgb,var(--bk-surface-2) 30%,var(--bk-surface)) 50%,var(--bk-surface-2) 70%);
background-size:300% 100%;animation:bk-shimmer 1.2s linear infinite}
.peek-skel i:nth-child(1){width:70%;height:22px}.peek-skel i:nth-child(2){width:96%}.peek-skel i:nth-child(3){width:88%}.peek-skel i:nth-child(4){width:60%}
@keyframes bk-shimmer{from{background-position:100% 0}to{background-position:0 0}}
.peek-pill{position:fixed;z-index:4;display:inline-flex;align-items:center;gap:5px;height:28px;padding:0 11px 0 9px;border-radius:99px;cursor:pointer;
border:0;background:var(--bk-surface);color:var(--bk-text);font-size:12.5px;font-weight:650;box-shadow:0 8px 20px -8px rgba(0,0,0,.35);
animation:bk-pill 320ms var(--bk-bounce);transition:background .15s,color .15s,transform 250ms var(--bk-bounce)}
.peek-pill:hover{background:var(--bk-accent);border-color:var(--bk-accent);color:var(--bk-accent-text);transform:scale(1.05)}
.peek-pill:active{transform:scale(.92)}
@keyframes bk-pill{from{opacity:0;transform:scale(.6) translateX(-6px)}}
.breath{position:fixed;inset:0;display:grid;place-items:center;background:color-mix(in srgb,var(--bk-bg) 92%,transparent);z-index:6}
.breath-box{display:flex;flex-direction:column;align-items:center;gap:var(--bk-s5);text-align:center}
.breath-circle{width:180px;height:180px;border-radius:50%;background:radial-gradient(circle,var(--bk-accent-soft),transparent 70%);
border:2px solid var(--bk-accent);transform:scale(.6)}
.toast{position:fixed;left:50%;bottom:24px;transform:translateX(-50%);background:var(--bk-text);color:var(--bk-bg);padding:8px 14px;border-radius:var(--bk-radius);
font-size:13px;font-weight:500;box-shadow:var(--bk-elev);z-index:7;}

@media (prefers-reduced-motion:reduce){*,*::before,*::after{animation-duration:0s!important;transition-duration:0s!important}
.breath-circle{animation:none;transform:scale(.8)}}
`;
