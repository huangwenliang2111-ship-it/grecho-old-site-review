(() => {
  document.addEventListener('click', e => {
    const target = e.target.closest('button');
    if (!target) return;
    if (target.hasAttribute('data-card')) {
      const dialog = document.getElementById('card-' + target.dataset.card);
      if (dialog && !dialog.open) dialog.showModal();
    }
    if (target.hasAttribute('data-dismiss')) target.closest('dialog')?.close();
    if (target.hasAttribute('data-gallery')) {
      const img = document.getElementById('j-large');
      if (!img) return;
      img.src = target.dataset.gallery;
      document.querySelectorAll('[data-gallery]').forEach(button => button.setAttribute('aria-pressed', String(button === target)));
    }
    if (target.hasAttribute('data-tab')) {
      const panel = document.getElementById('j-' + target.dataset.tab);
      if (!panel) return;
      document.querySelectorAll('.j-tab-panel').forEach(el => el.hidden = el !== panel);
      document.querySelectorAll('[data-tab]').forEach(button => button.setAttribute('aria-pressed', String(button === target)));
    }
  });
  document.addEventListener('DOMContentLoaded', () => {
  const initialDock = document.querySelector('.j-dock');
  if (initialDock && matchMedia('(max-width: 850px)').matches) initialDock.open = false;
  document.querySelectorAll('.j-card dialog').forEach(d => d.addEventListener('click', e => {
    if (e.target !== d) return;
    const b = d.getBoundingClientRect();
    if(e.clientX < b.left || e.clientX > b.right || e.clientY < b.top || e.clientY > b.bottom) d.close();
  }));

document.querySelectorAll(".j-process").forEach(process => {
  const strip=process.querySelector(".j-process-strip");
  const count=strip.children.length;
  const index=()=>Math.round(strip.scrollLeft / Math.max(1,strip.clientWidth));
  strip.addEventListener("scroll",()=>{process.querySelector("output").textContent=(index()+1)+" / "+count;});
  process.querySelectorAll("[data-step]").forEach(b=>b.addEventListener("click",()=>{
    const n=(index()+Number(b.dataset.step)+count)%count;strip.scrollTo({left:n*strip.clientWidth,behavior:"smooth"});
  }));
});
  }, {once:true});
})();