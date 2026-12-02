(() => {
  'use strict';
  const shell = document.querySelector('.gv-header');
  if (!shell) return;
  const menu = shell.querySelector('#gv-nav');
  const opener = shell.querySelector('.gv-mobile-toggle');
  const mobile = matchMedia('(max-width:950px)');
  const groups = Array.from(menu.querySelectorAll('.gv-nav-group'));
  const toggleMenu = open => {
    menu.classList.toggle('gv-expanded',open);
    opener.setAttribute('aria-expanded',String(open));
    opener.setAttribute('aria-label',open ? 'Close menu' : 'Open menu');
  };
  opener.addEventListener('click',() => toggleMenu(!menu.classList.contains('gv-expanded')));
  menu.querySelector('.gv-mobile-close').addEventListener('click',() => {toggleMenu(false);opener.focus();});
  menu.addEventListener('click',event => {if(event.target.closest('a') && mobile.matches) toggleMenu(false);});
  for (const group of groups) {
    const button=group.querySelector('.gv-more');
    if (!button) continue;
    button.addEventListener('click',() => {
      const open=!group.classList.contains('gv-open');
      for(const g of groups){g.classList.remove('gv-open');g.querySelector('.gv-more')?.setAttribute('aria-expanded','false');}
      group.classList.toggle('gv-open',open);button.setAttribute('aria-expanded',String(open));
    });
  }
  const popups=[];
  for(const [trigger,panel] of [['.gv-language','.gv-language-panel'],['.gv-search','.gv-search-panel']]){
    const button=shell.querySelector(trigger), box=shell.querySelector(panel);
    if (!button || !box) continue;
    popups.push([button,box]);
    button.addEventListener('click',() => {
      const show=box.hidden;
      for(const [b,p] of popups){p.hidden=true;b.setAttribute('aria-expanded','false');}
      box.hidden=!show;button.setAttribute('aria-expanded',String(show));
      if(show)box.querySelector('input')?.focus();
    });
  }
  function closePopups(){
    for(const [button,box] of popups){box.hidden=true;button.setAttribute('aria-expanded','false');}
    for(const g of groups){g.classList.remove('gv-open');g.querySelector('.gv-more')?.setAttribute('aria-expanded','false');}
  }
  document.addEventListener('click',e=>{if(!shell.contains(e.target)){closePopups();toggleMenu(false);}});
  document.addEventListener('keydown', event => {
    if (event.key !== 'Escape') return;
    const openedPopup = popups.find(([, panel]) => !panel.hidden);
    const focusTarget = openedPopup?.[0] ?? (menu.classList.contains('gv-expanded') ? opener : null);
    closePopups();
    toggleMenu(false);
    focusTarget?.focus();
  });
  const search=shell.querySelector('.gv-search-panel input');
  search.addEventListener('input',()=>{const links=Array.from(search.closest('.gv-search-panel').querySelectorAll('a'));
    for(const a of links)a.hidden=!a.textContent.toLowerCase().includes(search.value.trim().toLowerCase());
    search.closest('.gv-search-panel').querySelector('p').hidden=links.some(a=>!a.hidden);
  });
  const photos = [...document.querySelectorAll('[data-about-photo]')];
  const aboutButtons = [...document.querySelectorAll('[data-about-step]')];
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  let about = 0;
  let photoAnimations = [];
  function resetAboutPhoto() {
    photoAnimations.forEach(animation => animation.cancel());
    photoAnimations = [];
    photos.forEach((photo, index) => {
      photo.hidden = index !== about;
      photo.classList.remove('gv-about-outgoing');
      photo.toggleAttribute('inert', index !== about);
    });
  }
  function aboutEdges() {
    aboutButtons.forEach(button => {
      const target = about + Number(button.dataset.aboutStep);
      button.setAttribute('aria-disabled', String(target < 0 || target >= photos.length));
    });
  }
  for (const button of aboutButtons) button.addEventListener('click', () => {
    if (button.getAttribute('aria-disabled') === 'true') return;
    const direction = Number(button.dataset.aboutStep);
    resetAboutPhoto();
    const outgoing = photos[about];
    about += direction;
    aboutEdges();
    if (reducedMotion.matches || !outgoing.animate) { resetAboutPhoto(); return; }
    const current = photos[about];
    outgoing.classList.add('gv-about-outgoing');
    outgoing.inert = true;
    current.hidden = false;
    current.inert = false;
    const options = {duration: 850, easing: 'ease-in-out'};
    photoAnimations = [
      outgoing.animate([{transform: 'translateX(0)'}, {transform: 'translateX(' + (-direction * 100) + '%)'}], options),
      current.animate([{transform: 'translateX(' + (direction * 100) + '%)'}, {transform: 'translateX(0)'}], options),
    ];
    const currentRun = photoAnimations;
    Promise.allSettled(currentRun.map(animation => animation.finished)).then(() => {
      if (photoAnimations === currentRun) resetAboutPhoto();
    });
  });
  if (photos.length) {
    aboutEdges();
    reducedMotion.addEventListener('change', resetAboutPhoto);
  }
  let news=0;
  for(const btn of document.querySelectorAll('[data-news-step]')){
    btn.addEventListener('click',()=>{
      news=(news+Number(btn.dataset.newsStep)+3)%3;
      document.querySelectorAll('[data-news-item]').forEach((el,i)=>el.hidden=i!==news);
      document.querySelectorAll('[data-news-photo]').forEach((el,i)=>el.dataset.layer=String((i-news+3)%3));
    });
  }
})();
(() => {
  const dialog=document.querySelector('.gv-local-dialog');
  if(dialog){
    for(const trigger of document.querySelectorAll('[data-contact-preview]')){
      trigger.addEventListener('click',()=>{
        dialog.querySelector('h2').textContent=trigger.dataset.frame ? 'Leave Your Message' : trigger.dataset.contactPreview;
        dialog.querySelector('.gv-dialog-source').textContent=trigger.dataset.frame ? 'Homepage · slide '+trigger.dataset.frame+' · '+trigger.dataset.sourceTitle : 'Local '+trigger.dataset.contactPreview+' enquiry preview';
        const product=dialog.querySelector('.gv-dialog-product');
        product.hidden=!trigger.dataset.product;
        product.textContent=trigger.dataset.product ? trigger.dataset.product+' · '+trigger.dataset.productKey : '';
        dialog.querySelector('.gv-dialog-source').textContent+=' · '+location.origin+location.pathname;
        dialog.showModal();
      });
    }
    dialog.querySelector('.gv-dialog-close').addEventListener('click',()=>dialog.close());
  }
  document.querySelectorAll('.gv-menu-label').forEach(label=>{
    const toggle=label.nextElementSibling;
    label.addEventListener('click',()=>{toggle.click();label.setAttribute('aria-expanded',toggle.getAttribute('aria-expanded'));});
  });
})();
