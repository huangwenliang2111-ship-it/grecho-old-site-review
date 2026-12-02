/* GitHub Pages has no PHP query processing. Restore only captured pilot responses. */
(() => {
  const form = document.querySelector('.j-local-form');
  const params = new URLSearchParams(location.search);
  if (!form || !params.size) return;
  params.sort();
  const match = [...document.querySelectorAll('template[data-enquiry-query]')]
    .find(template => template.dataset.enquiryQuery === params.toString());
  if (match) {
    form.prepend(match.content.cloneNode(true));
    const canonical = document.querySelector('link[rel="canonical"]');
    if (canonical) canonical.href = location.origin + location.pathname + location.search;
  }
})();
