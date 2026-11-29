export function holdStyle() {
  if (document.getElementById('hold-vendor-style')) return;
  const style = document.createElement('style');
  style.id = 'hold-vendor-style';
  style.textContent = `
.hold-backdrop{position:fixed;inset:0;z-index:15;display:grid;place-items:center;background:#07110dc9;padding:12px;box-sizing:border-box}
.hold-window{width:min(620px,100%);max-height:92vh;overflow:auto;box-sizing:border-box;padding:clamp(14px,3vw,28px);background:linear-gradient(135deg,#233a30,#121f1a 70%);border:2px solid #a38c56;box-shadow:inset 0 0 0 3px #121e17,0 12px 48px #000a;color:#f6ebce;font:16px/1.45 Georgia,serif}
.hold-window header{display:flex;align-items:center;gap:16px}.hold-window header img{width:44px;height:92px;object-fit:contain;image-rendering:pixelated}.hold-window header button{margin-left:auto;align-self:flex-start}
.hold-window h2,.hold-window h3,.hold-window p{margin:0 0 8px;color:inherit}.hold-window h2{font-size:clamp(26px,5vw,38px);line-height:1.1}.hold-window header p,.hold-window small{color:#d5d1b8}.hold-window small,.hold-window strong{display:block}
.hold-progress{margin:14px 0;padding:16px;background:#10241e;border:1px solid #617553;border-radius:5px}.hold-progress h3{font-size:17px}.hold-progress progress{display:block;appearance:none;width:100%;height:16px;margin:8px 0;border-radius:10px;border:1px solid #a19766;background:#081711;overflow:hidden;color:#97cf76}.hold-progress progress::-webkit-progress-bar{background:#081711}.hold-progress progress::-webkit-progress-value{border-radius:8px;background:linear-gradient(90deg,#387c57,#93cd79 80%,#eed594);box-shadow:inset 0 2px 1px #fff5;transition:width .35s}.hold-progress progress::-moz-progress-bar{background:linear-gradient(90deg,#387c57,#eed594)}
.hold-window nav,.hold-topics{display:flex;gap:6px;flex-wrap:wrap}.hold-window button,.hold-window select,.hold-window input{font:inherit;color:#f7eed6;background:#23382e;border:1px solid #778267;border-radius:4px;padding:6px 10px;box-sizing:border-box;max-width:100%}.hold-window button{cursor:pointer}.hold-window button[aria-pressed=true],.hold-window button:hover:enabled{background:#475e43;border-color:#ddc98c}.hold-window button:disabled{opacity:.55;cursor:default}.hold-window :focus-visible{outline:2px solid #f6d78f;outline-offset:2px}
.hold-content{margin:14px 0;padding:14px 0;border-block:1px solid #55614a}.hold-content blockquote{margin:16px 0 0;padding-left:14px;border-left:3px solid #a29b6b}.hold-donation{display:grid;grid-template-columns:minmax(0,1fr) 6em;gap:10px;align-items:center}.hold-donation label>*{display:block;width:100%;margin-top:4px}.hold-reward{display:flex;align-items:center;gap:10px;flex-wrap:wrap;padding:10px 0;border-bottom:1px solid #435043}.hold-reward>div{flex:1 1 150px}.hold-message:empty{display:none}
@media(max-width:460px){.hold-donation{grid-template-columns:1fr}.hold-window{font-size:15px}.hold-window header{gap:8px}}
`;
  document.head.append(style);
}
