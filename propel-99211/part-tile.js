// The model BOM and the current step use tiles from the same CAD thumbnail sheet.
export function partTile(row,columns,rows) {
  const tile=document.createElement('span'), height=Math.ceil(rows/columns);
  tile.className='road-bom-tile';tile.setAttribute('aria-hidden','true');
  tile.style.backgroundSize=100*columns+'% '+100*height+'%';
  tile.style.backgroundPosition=(100*(row.tile%columns)/Math.max(1,columns-1))+'% '+
    (100*Math.floor(row.tile/columns)/Math.max(1,height-1))+'%';
  return tile;
}
