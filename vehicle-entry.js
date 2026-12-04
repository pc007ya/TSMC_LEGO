// Old vehicle bookmarks enter the same catalogue as a card selected on the homepage.
(() => {
  const url = new URL(location.href);
  const modes = ['overview','build','bom','files'];
  const mode = url.searchParams.get('catalog-embed');
  if (window.parent !== window && modes.includes(mode)) {
    document.documentElement.dataset.vehicleEmbed = mode;
    return;
  }
  const id = url.pathname.split('/').filter(Boolean).filter(p => p !== 'index.html').pop();
  if (!['road-bike-11380','propel-99211','ducati-42238'].includes(id)) return;
  const target = new URL('../', url);
  target.search = url.search;
  target.searchParams.delete('catalog-embed');
  target.searchParams.set('set',id);
  target.hash = url.hash;
  location.replace(target.href);
})();
