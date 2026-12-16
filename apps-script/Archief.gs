// ---------- Roadbook: bestanden archiveren in de projectmap ----------
// Apart scriptbestand naast Code.gs. In de Apps Script-editor: + (Bestand toevoegen) > Script, naam "Archief",
// deze hele tekst erin plakken, opslaan en opnieuw implementeren (Implementeren > Implementaties beheren > Nieuwe versie).
// Code.gs hoeft niet te veranderen: onderaan wordt de actie "pfMove" bij de bestaande acties gezet.
//
// pfMove(map, paden, naarArchief)
//   naarArchief = true : de gekozen bestanden van de projectmap naar de submap "Archived" (wordt aangemaakt als ze er niet is)
//   naarArchief = false: de gekozen bestanden van "Archived" terug naar de projectmap
// Enkel bestanden die rechtstreeks in die map staan worden verplaatst. Bestaat er al een bestand met dezelfde naam,
// dan krijgt het verplaatste bestand een nummertje erbij (Dropbox autorename). Er wordt niets verwijderd.
// Gebruikt dbxApi_ uit Code.gs (zelfde Dropbox-koppeling als de rest van de app).
const PF_ARCH_ = 'Archived';
function pfMove_(folder, paths, toArchive) {
  const bad = p => !/^\//.test(p) || /(^|\/)\.\.?(\/|$)/.test(p);
  folder = String(folder || '').replace(/\/+$/, '');
  if (!folder || bad(folder)) throw new Error('Ongeldige map');
  const arch = folder + '/' + PF_ARCH_, from = toArchive ? folder : arch, to = toArchive ? arch : folder;
  const pre = from.toLowerCase() + '/';
  const L = (Array.isArray(paths) ? paths : []).map(String)
    .filter(p => !bad(p) && p.toLowerCase().startsWith(pre) && p.slice(pre.length).indexOf('/') < 0 && p.length > pre.length);
  if (!L.length) throw new Error('Geen bestanden gekozen');
  if (L.length > 200) throw new Error('Kies maximaal 200 bestanden tegelijk');
  if (toArchive) { try { dbxApi_('files/create_folder_v2', { path: arch, autorename: false }); } catch (e) { /* bestaat al */ } }
  const entries = L.map(p => ({ from_path: p, to_path: to + '/' + p.slice(pre.length) }));
  let j = dbxApi_('files/move_batch_v2', { entries, autorename: true });
  const job = j['.tag'] == 'async_job_id' ? j.async_job_id : '';
  for (let n = 0; job && j['.tag'] != 'complete' && j['.tag'] != 'failed'; n++) {
    if (n > 50) throw new Error('Dropbox is nog bezig met verplaatsen. Kijk straks opnieuw.');
    Utilities.sleep(500);
    j = dbxApi_('files/move_batch/check_v2', { async_job_id: job });
  }
  if (j['.tag'] == 'failed') throw new Error('Verplaatsen in Dropbox is niet gelukt.');
  const res = j.entries || [], failed = [];
  res.forEach((r, i) => { if (r['.tag'] != 'success') failed.push(entries[i].from_path.split('/').pop()); });
  return { moved: res.length - failed.length, failed, folder: to };
}
// bij de acties van de app zetten (try: als dit bestand vóór Code.gs geladen wordt, gebeurt er gewoon niets)
try { API_.pfMove = pfMove_; } catch (e) {}
