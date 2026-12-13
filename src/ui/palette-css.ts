import { OPEN_PROPS } from './open-props';

export const SHADOW_BASE_CSS = `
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
.ellipsis{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.bk-dot{display:inline-block;width:7px;height:7px;flex:none;border-radius:50%;background:var(--c-dot,var(--bk-muted))}
.kbd{display:inline-flex;align-items:center;justify-content:center;min-width:20px;height:20px;padding:0 5px;border-radius:5px;
border:1px solid var(--bk-border);border-bottom-width:2px;background:var(--bk-surface);color:var(--bk-muted);font-size:11px;font-family:var(--bk-font)}
`;

export const PALETTE_CSS = `
.overlay{position:fixed;inset:0;background:rgba(0,0,0,.32);display:flex;align-items:flex-start;justify-content:center;padding-top:calc(12vh / var(--bk-zoom,1));z-index:5}
.palette{width:min(620px,calc(100% - 32px));background:var(--bk-surface);border:1px solid var(--bk-border);border-radius:var(--bk-modal-radius);
box-shadow:var(--bk-elev);overflow:hidden;display:flex;flex-direction:column;max-height:calc(70vh / var(--bk-zoom,1))}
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

.palette{animation:var(--bk-motion,none) 180ms var(--ease-3)}
@media (prefers-reduced-motion:reduce){.palette{animation-duration:0s!important}}
`;
