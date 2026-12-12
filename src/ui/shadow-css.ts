import { HUE_CSS } from '../features/themes/hues';
import { OPEN_PROPS } from './open-props';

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
:host{all:initial;${OPEN_PROPS}
--bk-s1:4px;--bk-s2:8px;--bk-s3:12px;--bk-s4:16px;--bk-s5:24px;--bk-s6:32px;
--bk-card-radius:calc(var(--bk-radius) + 4px);--bk-modal-radius:16px;
--bk-elev:0 16px 40px -8px rgba(0,0,0,.22);--bk-t:150ms var(--ease-3);--bk-bounce:cubic-bezier(.34,1.56,.64,1)}
*,*::before,*::after{box-sizing:border-box}
.launcher,.drawer,.overlay,.breath,.toast{font-family:var(--bk-font);font-size:14px;line-height:1.45;color:var(--bk-text);
-webkit-font-smoothing:antialiased;text-rendering:optimizeLegibility}
[hidden]{display:none!important}
button,input,select,textarea{font:inherit;color:inherit}
a{color:var(--bk-accent);text-decoration:none}a:hover{text-decoration:underline}
:focus-visible{outline:2px solid var(--bk-accent);outline-offset:2px;border-radius:4px}
.bk-num{font-variant-numeric:tabular-nums}
.bk-i{display:inline-flex;flex:none}.bk-icon{display:block}
${HUE_CSS}
.sr-only{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}
.muted{color:var(--bk-muted)}.danger{color:var(--bk-danger)}.success{color:var(--bk-success)}
.row{display:flex;align-items:center;gap:var(--bk-s2)}.grow{flex:1;min-width:0}
.stack{display:flex;flex-direction:column;gap:var(--bk-s3)}
.ellipsis{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
h2,h3,h4{margin:0;font-weight:600;letter-spacing:0}
h2{font-size:16px}h3{font-size:14px}
.title{font-size:20px;font-weight:600;letter-spacing:-.3px}
.big{font-size:28px;font-weight:600;letter-spacing:-.3px;font-variant-numeric:tabular-nums;line-height:1.1}
.small{font-size:13px}

.btn{display:inline-flex;align-items:center;justify-content:center;gap:6px;height:38px;padding:0 var(--bk-s4);
border-radius:var(--bk-radius);border:1px solid transparent;background:transparent;cursor:pointer;font-weight:500;
font-size:14px;white-space:nowrap;transition:background var(--bk-t),border-color var(--bk-t),color var(--bk-t),transform var(--bk-t)}
.btn:disabled{opacity:.5;cursor:not-allowed}
.btn-primary{background:var(--bk-accent);color:var(--bk-accent-text)}
.btn-primary:hover:not(:disabled){filter:brightness(1.06)}
.btn:active:not(:disabled){transform:scale(.98)}
.btn-outline{border-color:var(--bk-border);background:var(--bk-surface-2)}
.btn-outline:hover,.btn-ghost:hover{background:var(--bk-surface-2)}
.btn-ghost{color:var(--bk-muted)}.btn-ghost:hover{color:var(--bk-text)}
.btn-sm{height:32px;padding:0 var(--bk-s3);font-size:13px}
.btn-icon{width:38px;padding:0}.btn-sm.btn-icon{width:32px}
.btn[aria-pressed="true"]{background:var(--bk-surface-2);color:var(--bk-text)}

.input,.textarea,.select{width:100%;height:38px;padding:0 var(--bk-s3);border-radius:var(--bk-radius);border:1px solid var(--bk-border);
background:var(--bk-surface);color:var(--bk-text);font-size:14px;transition:border-color var(--bk-t)}
.textarea{height:auto;min-height:160px;padding:var(--bk-s3);resize:vertical;line-height:1.55;font-family:var(--bk-font)}
.input:focus,.textarea:focus,.select:focus{outline:none;border-color:var(--bk-accent);box-shadow:0 0 0 3px var(--bk-accent-soft)}
.input::placeholder,.textarea::placeholder,.quick input::placeholder{color:var(--bk-muted)}
.input-sm{height:32px;font-size:13px;padding:0 var(--bk-s2)}
input[type="checkbox"].check{appearance:none;width:18px;height:18px;flex:none;margin:0;border:1.5px solid color-mix(in srgb,var(--bk-muted) 75%,var(--bk-surface));border-radius:6px;
display:grid;place-items:center;cursor:pointer;transition:background var(--bk-t),border-color var(--bk-t),transform var(--bk-t)}
input[type="checkbox"].check:hover{border-color:var(--bk-text)}input[type="checkbox"].check:active{transform:scale(.88)}
input[type="checkbox"].check:checked{background:var(--bk-accent);border-color:var(--bk-accent)}
input[type="checkbox"].check:checked::after{content:"";width:9px;height:4px;border:2px solid var(--bk-surface);border-top:0;border-right:0;
transform:translateY(-1px) rotate(-45deg)}
[data-just] input.check:checked{animation:bk-check 360ms var(--bk-bounce)}
@keyframes bk-check{0%{transform:scale(.7)}60%{transform:scale(1.22)}}
input[type="range"]{width:100%;accent-color:var(--bk-accent)}
label.label{font-size:13px;font-weight:500;color:var(--bk-muted)}
.field{display:flex;flex-direction:column;gap:var(--bk-s1)}

.card{background:var(--bk-surface);border:1px solid var(--bk-border);border-radius:var(--bk-card-radius);padding:var(--bk-s4)}
.card.stack{gap:var(--bk-s3)}
.badge{display:inline-flex;align-items:center;gap:4px;height:22px;padding:0 9px;border-radius:var(--radius-round);font-size:12px;font-weight:500;
background:var(--bk-surface-2);color:var(--bk-text);white-space:nowrap;font-variant-numeric:tabular-nums}
.bk-dot{display:inline-block;width:7px;height:7px;flex:none;border-radius:50%;background:var(--c-dot,var(--bk-muted))}
.course-tag{display:inline-flex;align-items:center;gap:6px;min-width:0;max-width:180px}
.kbd{display:inline-flex;align-items:center;justify-content:center;min-width:20px;height:20px;padding:0 5px;border-radius:5px;
border:1px solid var(--bk-border);border-bottom-width:2px;background:var(--bk-surface);color:var(--bk-muted);font-size:11px;font-family:var(--bk-font)}
.tabs{position:relative;display:flex;border-bottom:1px solid var(--bk-border)}
.tabs::before{content:"";position:absolute;left:0;bottom:-1px;height:2px;margin:0 12px;width:calc(100%/var(--n,1) - 24px);border-radius:2px;
background:var(--bk-accent);transform:translateX(calc(var(--i,0)*(100% + 24px)));transition:transform 260ms var(--ease-spring-2)}
.tabs button{flex:1;min-width:0;height:38px;border:0;background:transparent;cursor:pointer;color:var(--bk-muted);
font-weight:500;font-size:13px;display:inline-flex;align-items:center;justify-content:center;gap:6px;transition:color var(--bk-t)}
.tabs button:hover,.tabs button[aria-selected="true"]{color:var(--bk-text)}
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

/* launcher + drawer */
.launcher{position:fixed;right:20px;bottom:20px;height:46px;padding:0 16px;border-radius:var(--radius-round);display:inline-flex;align-items:center;gap:8px;cursor:pointer;
background:var(--bk-accent);color:var(--bk-accent-text);border:1px solid var(--bk-accent);font-weight:600;box-shadow:var(--bk-elev);
transition:transform var(--bk-t),filter var(--bk-t);z-index:2}
.launcher:hover{transform:translateY(-1px);filter:brightness(1.07)}
.launcher-count{min-width:22px;height:22px;margin-right:-6px;padding:0 6px;border-radius:var(--radius-round);display:inline-flex;align-items:center;justify-content:center;
background:var(--bk-accent-text);color:var(--bk-accent);font-size:12px;font-weight:700}
.drawer{position:fixed;top:0;right:0;height:100%;width:420px;max-width:100%;display:flex;flex-direction:column;background:var(--bk-surface);
border-left:1px solid var(--bk-border);box-shadow:var(--bk-elev);visibility:hidden;z-index:3}
.drawer[data-open="true"]{visibility:visible}
.drawer[data-open="true"],.drawer [role=tabpanel],.quick-theme,.palette,.breath-box{animation:var(--bk-motion,none) 180ms var(--ease-3)}
.drawer-head{display:flex;flex-wrap:wrap;align-items:center;gap:var(--bk-s2);padding:var(--bk-s3) var(--bk-s4) var(--bk-s2)}
.brand,.launcher{font-family:"Bookie Parkinsans",var(--bk-font);font-weight:700}
.brand{display:flex;align-items:center;gap:6px;font-size:16px;color:var(--bk-text)}
.brand-logo{display:block;flex:none}
.brand .bk-i{color:var(--bk-muted)}
.drawer-tabs{padding:0 var(--bk-s4)}
.drawer-body{flex:1;overflow:auto;padding:14px var(--bk-s4);display:flex;flex-direction:column;gap:var(--bk-s4);overscroll-behavior:contain}
.drawer-foot{display:flex;align-items:center;justify-content:space-between;gap:var(--bk-s2);padding:var(--bk-s2) var(--bk-s4);
border-top:1px solid var(--bk-border);color:var(--bk-muted);font-size:13px}

.quick-theme{position:absolute;top:54px;left:12px;right:12px;max-height:calc(100% - 66px);overflow:auto;z-index:4;padding:12px;
display:flex;flex-direction:column;gap:8px;background:var(--bk-surface);border:1px solid var(--bk-border);border-radius:var(--bk-card-radius);
box-shadow:var(--bk-elev);font-size:13px}
.qt-row{display:flex;align-items:center;justify-content:space-between;gap:8px;min-height:32px}
.swatches{display:grid;grid-template-columns:repeat(auto-fill,minmax(30px,1fr));gap:9px;padding:3px}
.swatch{height:30px;padding:0;border:1px solid var(--bk-border);border-radius:8px;cursor:pointer}
.swatch[aria-pressed="true"]{outline:2px solid var(--bk-accent);outline-offset:2px}

.summary{display:flex;align-items:center;gap:14px;padding:2px 4px}
.sec{display:flex;flex-direction:column}
.sec-head{display:flex;align-items:center;gap:var(--bk-s2);width:100%;min-height:34px;margin:0;padding:0 4px;border:0;border-bottom:1px solid var(--bk-border);
background:transparent;text-align:left;font-size:14px;font-weight:600}
button.sec-head{cursor:pointer}.sec-head .n{color:var(--bk-muted);font-weight:400}.sec-head .bk-i{margin-left:auto;color:var(--bk-muted)}
.quick{display:flex;align-items:center;gap:var(--bk-s3);min-height:42px;padding:0 5px;border-radius:var(--bk-radius);color:var(--bk-muted)}
.quick input{flex:1;min-width:0;height:40px;border:0;outline:0;background:transparent;color:var(--bk-text)}
.quick:focus-within{box-shadow:inset 0 0 0 2px var(--bk-accent)}
.task-list{display:flex;flex-direction:column}
.task{display:flex;align-items:flex-start;gap:var(--bk-s3);min-height:44px;padding:11px 4px 11px 5px;border-bottom:1px solid var(--bk-border);transition:background var(--bk-t)}
.task:last-child{border-bottom:0}.task:hover{background:var(--bk-surface-2)}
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

.course-row{display:grid;grid-template-columns:minmax(0,1fr) auto auto;align-items:center;gap:var(--bk-s3);width:100%;min-height:48px;
padding:10px 4px;border:0;border-bottom:1px solid var(--bk-border);background:transparent;text-align:left;cursor:pointer}
.course-row:last-child{border-bottom:0}.course-row:hover{background:var(--bk-surface-2)}
.course-row .course-tag{max-width:none}
.course-head{display:flex;align-items:center;gap:var(--bk-s2);min-width:0;padding:0 4px}
.grade{font-variant-numeric:tabular-nums;font-weight:600;text-align:right}
.cat{border:1px solid var(--bk-border);border-radius:var(--bk-card-radius);overflow:hidden}
.cat-head{display:flex;justify-content:space-between;gap:var(--bk-s2);padding:10px var(--bk-s3);font-size:13px;font-weight:600}
.item{display:grid;grid-template-columns:minmax(0,1fr) 72px 44px;gap:var(--bk-s2);align-items:center;min-height:44px;padding:6px var(--bk-s3);border-top:1px solid var(--bk-border);font-size:13px}
.item input{height:32px;text-align:right;font-variant-numeric:tabular-nums}
.item[data-changed="true"] input{border-color:var(--bk-accent);background:var(--bk-accent-soft)}
.item[data-dropped="true"] .item-name{text-decoration:line-through;color:var(--bk-muted)}

/* timer */
.timer{display:flex;flex-direction:column;align-items:center;gap:var(--bk-s2);padding:var(--bk-s5) var(--bk-s4)}
.timer .clock{font-size:56px;font-weight:600;letter-spacing:-1.5px;font-variant-numeric:tabular-nums;line-height:1}
.timer[data-running="true"] .badge{animation:bk-pulse 2.4s ease-in-out infinite}
@keyframes bk-pulse{0%,100%{box-shadow:0 0 0 0 transparent}50%{box-shadow:0 0 0 6px color-mix(in srgb,var(--bk-accent) 24%,transparent)}}
.quote{font-size:14px;font-style:italic;text-align:center;color:var(--bk-muted);padding:0 var(--bk-s4);margin:0}
.player iframe{width:100%;border:0;border-radius:var(--bk-card-radius);background:var(--bk-surface-2)}

/* notes */
.md{line-height:1.6;overflow-wrap:anywhere}.md h2{font-size:16px;margin:12px 0 4px}.md h3,.md h4,.md h5{font-size:14px;margin:10px 0 4px}
.md p{margin:0 0 8px}.md ul,.md ol{margin:0 0 8px;padding-left:20px}.md code{background:var(--bk-surface-2);padding:1px 4px;border-radius:4px;font-size:13px}
.md pre{background:var(--bk-surface-2);padding:var(--bk-s3);border-radius:var(--bk-radius);overflow:auto}.md blockquote{margin:0 0 8px;padding:8px 12px;background:var(--bk-surface-2);border-radius:var(--bk-radius);color:var(--bk-muted)}
.md mark{background:color-mix(in srgb,var(--bk-highlight) 60%,transparent);color:inherit}.md li.task{list-style:none;margin-left:-20px}
.flash{perspective:900px;height:180px;cursor:pointer}
.flash-inner{position:relative;width:100%;height:100%;transition:transform 300ms var(--ease-3);transform-style:preserve-3d}
.flash[data-flipped="true"] .flash-inner{transform:rotateY(180deg)}
.flash-face{position:absolute;inset:0;display:grid;place-items:center;padding:var(--bk-s4);text-align:center;backface-visibility:hidden;
border:1px solid var(--bk-border);border-radius:var(--bk-card-radius);background:var(--bk-surface);font-size:15px;overflow:auto}
.flash-back{transform:rotateY(180deg);background:var(--bk-surface-2)}

/* palette */
.overlay{position:fixed;inset:0;background:rgba(0,0,0,.32);display:flex;align-items:flex-start;justify-content:center;padding-top:calc(12vh / var(--bk-zoom));z-index:5}
.palette{width:min(620px,calc(100% - 32px));background:var(--bk-surface);border:1px solid var(--bk-border);border-radius:var(--bk-modal-radius);
box-shadow:var(--bk-elev);overflow:hidden;display:flex;flex-direction:column;max-height:calc(70vh / var(--bk-zoom))}
@keyframes slide{from{opacity:.65;translate:0 6px}}
@keyframes pop{from{opacity:.65;scale:.98}}
.palette-input{display:flex;align-items:center;gap:var(--bk-s2);padding:0 var(--bk-s4);border-bottom:1px solid var(--bk-border);color:var(--bk-muted)}
.palette-input input{flex:1;min-width:0;height:52px;border:0;background:transparent;font-size:15px;color:var(--bk-text);outline:none}
.palette-list{overflow:auto;padding:6px;margin:0;list-style:none}
.palette-group{padding:10px 10px 4px;font-size:12px;font-weight:600;color:var(--bk-muted)}
.palette-item{display:flex;align-items:center;gap:var(--bk-s3);padding:0 10px;height:42px;border-radius:var(--bk-radius);cursor:pointer;color:var(--bk-text)}
.palette-item[aria-selected="true"]{background:var(--bk-surface-2)}
.palette-item .hint{margin-left:auto;font-size:13px;color:var(--bk-muted)}
.palette-item mark{background:none;color:var(--bk-accent);font-weight:600}
.palette-foot{display:flex;gap:var(--bk-s4);padding:8px var(--bk-s4);border-top:1px solid var(--bk-border);font-size:12px;color:var(--bk-muted)}

/* breathing */
.breath{position:fixed;inset:0;display:grid;place-items:center;background:color-mix(in srgb,var(--bk-bg) 92%,transparent);z-index:6}
.breath-box{display:flex;flex-direction:column;align-items:center;gap:var(--bk-s5);text-align:center}
.breath-circle{width:180px;height:180px;border-radius:50%;background:radial-gradient(circle,var(--bk-accent-soft),transparent 70%);
border:2px solid var(--bk-accent);transform:scale(.6)}
.toast{position:fixed;left:50%;bottom:24px;transform:translateX(-50%);background:var(--bk-text);color:var(--bk-bg);padding:8px 14px;border-radius:var(--bk-radius);
font-size:13px;font-weight:500;box-shadow:var(--bk-elev);z-index:7;}

@media (prefers-reduced-motion:reduce){*,*::before,*::after{animation-duration:0s!important;transition-duration:0s!important}
.breath-circle{animation:none;transform:scale(.8)}}
`;
