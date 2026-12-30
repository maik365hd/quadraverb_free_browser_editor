/* End-to-end test with a simulated Quadraverb:  node test/e2e.js [file.syx]
 * needs Playwright. The simulated unit has its own table of the edit messages, typed from the service manual (pages 20-32),
 * so a wrong function, page or address in the editor shows up as a difference. With a bank file as argument its programs are checked too. */
'use strict';
const { chromium } = require('playwright'), fs = require('fs'), os = require('os'), path = require('path');
const FILE = 'file://' + path.resolve(__dirname, '../index.html');
let ok = 0; const bad = [];
const check = (n, c, x) => { if (c) ok++; else { bad.push(n); console.log('FAIL  ' + n + (x !== undefined ? '  ' + JSON.stringify(x).slice(0, 400) : '')); } };

/* ---------- runs inside the page before the editor starts ---------- */
function fakeUnit() {
  delete window.showSaveFilePicker;
  const D = window.UNIT = { programs: [], edit: null, cur: 0, tx: [], mute: false, drop: {}, delay: 4, split: false, edits: 0, ignored: [] };
  const pack = (d) => { let s = ''; for (const x of d) s += x.toString(2).padStart(8, '0'); while (s.length % 7) s += '0'; return s.match(/.{7}/g).map(x => parseInt(x, 2)); };
  const unpack = (d, n) => { const s = d.map(x => x.toString(2).padStart(7, '0')).join(''); return Array.from({ length: n }, (_, i) => parseInt(s.slice(i * 8, i * 8 + 8), 2)); };
  D.pack = pack;
  /* service manual: function -> page list; an entry is an address, or 'msb,lsb' */
  const table = (b) => {
    const c = b[0x44], dt = b[0x27], pt = b[0x1A], rt = b[0x32], pre = b[0x45] === 0, F = {};
    const eq3 = ['0,1', '2,3', '4,5', 6, '7,8', '9,10', '11,12'];
    F[4] = { 0: eq3, 4: eq3, 1: [0x0D], 2: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11], 3: ['0,1', '2,3', '14,15', 0x10, '17,18', '4,5', 6, '7,8', '19,20', 0x15, '22,23', '9,10', '11,12'] }[c] || [];
    const time = dt === 1 ? ['42,43', 0x2C, '45,46', 0x2F] : ['42,43', 0x2C];
    F[2] = c === 0 ? [0x27, 0x28, 0x29, ...time] : [1, 5, 6].includes(c) ? [0x27, 0x29, ...time] : c === 2 ? [0x27, 0x28, ...time] : c === 7 ? [0x1F, 0x18, 0x19, 0x23, 0x24, 0x30, 0x26, 0x31] : [];
    if (c === 3) {
      const tp = [['13,24', 0x19, 0x1F, 0x22], ['35,36', 0x26, 0x2A, 0x2B], ['44,45', 0x2E, 0x2F, 0x30], ['49,50', 0x33, 0x34, 0x35], ['54,55', 0x38, 0x39, 0x3A], ['59,60', 0x3D, 0x3E, 0x3F], ['64,65', 0x42, 0x43, 0x4A], ['75,76', 0x4D, 0x4E, 0x4F]][b[0x69]];
      F[2] = [0x27, 0x28, 0x29, ...(dt === 3 ? [0x69, ...tp, 0x68] : time)];
    }
    F[3] = { 0: null, 3: null, 1: [0x22, 0x23, 0x24], 4: [0x1A, 0x1C, 0x1D, 0x1E], 5: ['66,67', 0x78, 0x79], 6: [0x25, 0x1E, 0x4B, 0x4C, 0x4D, 0x4E, 0x4F] }[c];
    if (c === 0 || c === 3) F[3] = [0x1A, 0x1B, ...(pt < 2 ? [0x1C, 0x1D, 0x1E, 0x20] : pt < 4 ? [0x1D, 0x1E, 0x20, 0x25] : pt === 4 ? [0x21] : [0x1D, 0x1E])];
    const dens = rt === 3 ? [] : [0x3D], gate = rt === 4 ? [] : [0x3E, 0x3F, 0x40, 0x41], tail = [0x37, 0x38, 0x39, 0x3A, ...dens, 0x3B, 0x3C, ...gate];
    F[1] = [0, 1, 5, 6].includes(c) ? [0x32, 0x34, 0x35, 0x36, ...tail] : c === 4 ? [0x32, 0x34, ...tail] : [];
    const d = pre ? [0x46, 0x47] : [0x47, 0x46];
    F[8] = { 0: [0x45, ...d, 0x48, 0x49, 0x4A], 1: [0x47, 0x48, 0x49, 0x4A], 2: [0x47, 0x46, 0x49], 3: [0x45, ...d, 0x48, 0x49], 4: [0x45, ...d, , , 0x4A], 5: [0x47, 0x46, 0x48, 0x49, 0x4A], 6: [0x47, 0x46, 0x48, 0x49, 0x4A], 7: [0x46, 0x47] }[c];
    F[9] = c === 7 ? [] : Array.from({ length: 24 }, (_, i) => 0x50 + i); F[7] = [0x44];
    return F;
  };
  const input = { id: 'in1', name: 'QV In', state: 'connected', onmidimessage: null };
  const emit = (b) => { if (!input.onmidimessage) return; if (D.split) { for (let i = 0; i < b.length; i += 50) { input.onmidimessage({ data: Uint8Array.from(b.slice(i, i + 50)) }); input.onmidimessage({ data: Uint8Array.from([0xFE]) }); } } else input.onmidimessage({ data: Uint8Array.from(b) }); };
  D.emit = emit; D.dump = (p) => [0xF0, 0, 0, 0x0E, 2, 2, p, ...pack(p < 100 ? D.programs[p] : D.edit), 0xF7];
  const output = {
    id: 'out1', name: 'QV Out', state: 'connected',
    send(bytes) {
      const m = Array.from(bytes); D.tx.push(m); if (D.mute) return;
      if ((m[0] & 0xF0) === 0xC0) { D.cur = m[1]; D.edit = D.programs[m[1]].slice(); return; }
      if (m[0] !== 0xF0) return;
      if (m.slice(0, 5).join() !== '240,0,0,14,2' || m[m.length - 1] !== 0xF7 || m.slice(1, -1).some(x => x > 127)) { D.ignored.push(m); return; }
      if (m[5] === 3) setTimeout(() => { if (!D.mute) emit(D.dump(m[6])); }, D.delay);
      else if (m[5] === 2) { const b = unpack(m.slice(7, -1), 128); if (m.length !== 155) D.ignored.push(m); else if (m[6] < 100) { if (D.drop[m[6]] > 0) D.drop[m[6]]--; else D.programs[m[6]] = b; } else D.edit = b; }
      else if (m[5] === 1) {
        const [fn, pg, a, b, c] = m.slice(6, 11), v = ((b & 0x3F) << 10) | ((c >> 5) << 8) | (a << 1) | (b >> 6), at = (table(D.edit)[fn] || [])[pg];
        if (at === undefined || m.length !== 12) { D.ignored.push(m); return; }
        if (typeof at === 'string') { const [x, y] = at.split(',').map(Number); D.edit[x] = v >> 8; D.edit[y] = v & 255; } else { if (v > 255) D.ignored.push(m); D.edit[at] = v; } D.edits++;
      }
    }
  };
  D.access = { inputs: new Map([['in1', input]]), outputs: new Map([['out1', output]]), onstatechange: null };
  navigator.requestMIDIAccess = async (o) => { D.sysex = o && o.sysex; return D.access; };
  /* not before the document exists: an earlier access makes Chromium lose the storage at the next reload */
  const m = new MutationObserver(() => { if (!document.head) return; m.disconnect();
    if (!localStorage.getItem('quadraverb.settings')) localStorage.setItem('quadraverb.settings', JSON.stringify({ inId: 'in1', outId: 'out1', pacing: 20, settle: 50, timeout: 200, retries: 1 })); }); m.observe(document, { childList: true, subtree: true });
}
const fillUnit = () => { const { Q } = window.QVE; for (let i = 0; i < 100; i++) { const b = Q.INIT.slice(); Q.setName(b, 'PROG ' + i); b[0x39] = i; UNIT.programs.push(b); } UNIT.edit = UNIT.programs[7].slice(); Q.setName(UNIT.edit, 'EDITBUF'); };

(async () => {
  const browser = await chromium.launch(), ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, acceptDownloads: true }), errs = [], net = [];
  await ctx.addInitScript(fakeUnit); await ctx.addInitScript('document.addEventListener("DOMContentLoaded",()=>{(' + fillUnit + ')()})');
  const p = await ctx.newPage(); p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); }); p.on('request', r => { if (!/^(file|blob|data):/.test(r.url())) net.push(r.url()); });
  const ev = (f, a) => p.evaluate(f, a), txt = (s) => p.textContent(s), until = (f, a, ms = 5000) => p.waitForFunction(f, a, { timeout: ms }).then(() => true, () => false);
  const btn = (t) => p.click(`.modal .mf button:has-text("${t}")`), tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'qv-')), save = async (go) => { const [d] = await Promise.all([p.waitForEvent('download'), go()]); const f = path.join(tmp, d.suggestedFilename()); await d.saveAs(f); return f; };
  const second = structure(browser);                                     // runs at the same time in its own window
  await p.goto(FILE);

  /* connection */
  check('asks for SysEx', await ev(() => UNIT.sysex === true));
  check('edit buffer of the unit shown after start', await until(() => QVE.Editor.name === 'EDITBUF')); check('status connected', (await txt('#statusTxt')) === 'Quadraverb verbunden'); check('source edit buffer', (await txt('#edSource')) === 'EDIT-BUFFER');
  check('start sends one request only', await ev(() => UNIT.tx.length === 1 && UNIT.tx[0].join() === '240,0,0,14,2,3,100,247'));

  /* data format */
  const fmt = await ev(() => {
    const { Q } = QVE, r = () => Array.from({ length: 128 }, () => Math.floor(Math.random() * 256)), a = r(), l = Array.from({ length: 100 }, r); l.forEach(b => { b[0x44] &= 7; }); a[0x44] = 0;
    const one = Q.msgDump(5, a), bank = Q.msgBank(l), stream = [240, 0, 0, 14, 2, 2, 127, ...UNIT.pack(l.flat()), 247];
    const same = (m) => { const x = Q.parseFile(Uint8Array.from(m)); return x.items.length === 100 && x.items.every((it, i) => it.prog === i && it.bytes.join() === l[i].join()); };
    return { one: one.length, bank: bank.length, stream: stream.length, back: Q.parseDump(one).programs[0].join() === a.join(), prog: Q.parseDump(one).prog, pack: Q.pack(a).join() === UNIT.pack(a).join(), b1: same(bank), b2: same(stream), b3: same(l.flatMap((b, i) => Q.msgDump(i, b))), junk: Q.parseFile(Uint8Array.from([1, 2, 240, 67, 1, 247, ...one, 240, 0])) };
  });
  check('message lengths 155 / 14708 / 14637', fmt.one === 155 && fmt.bank === 14708 && fmt.stream === 14637, [fmt.one, fmt.bank, fmt.stream]); check('packing', fmt.back && fmt.pack && fmt.prog === 5); check('three bank formats are read', fmt.b1 && fmt.b2 && fmt.b3); check('foreign data skipped', fmt.junk.items.length === 1 && fmt.junk.skipped === 2, fmt.junk.skipped);

  /* default values of the manual */
  const def = await ev(() => { const b = QVE.Q.INIT, o = {}; QVE.Q.layout(b).all.forEach(x => { o[x.k] = x.f(QVE.Q.get(b, x)); }); return o; });
  const want = { loF: '200', loA: '0.00', miF: '2000', miW: '1.00', hiF: '8000', pT: 'Stereo Chorus', pI: 'Post-EQ', wav: 'Triangle', spd: '20', dep: '50', pfb: '0%', dT: 'Stereo', dI: 'Post-EQ', dM: '0', dLt: '100', dLf: '0%', dRt: '100', rT: 'Plate 1', rI1: 'Delay Mix Input', rI2: 'Delay Output', rM: '0', rPd: '40', rPm: '99→', rDe: '50', rDi: '8', rDn: '8', rLo: '0', rHi: '−20', gO: 'Off', gH: '0', gR: '80', gL: '0%', mT: 'Pre-EQ', dir: '99', mas: '50', fxL: '50', dlL: '50', rvL: '50', mS1: 'Pitch Bend', mG1: 'Rev In Mix', mA1: '0' };
  for (const k in want) check('default ' + k, def[k] === want[k], [def[k], want[k]]);

  /* signal chain */
  const chains = () => p.$$eval('#chainBtns button', l => l.map(e => e.textContent)), blocks = () => p.$$eval('#chainView .cblk b', l => l.map(e => e.textContent).join('>'));
  check('Original: 5 chains', (await chains()).join(' ') === 'E.P.D.R L.D.R G.D E.P.D E.R', await chains()); check('Original without multi tap and panning', await ev(() => { QVE.UI.toggle('DELAY'); QVE.UI.toggle('MIX'); const f = (k) => document.querySelectorAll(`select[data-p="${k}"] option`).length; const r = [f('dT'), f('mT')]; QVE.UI.toggle('DELAY'); QVE.UI.toggle('MIX'); return r.join() === '3,2'; }));
  await p.click('[data-model="plus"]'); check('Plus: 8 chains', (await chains()).join(' ') === 'E.P.D.R L.D.R G.D E.P.D E.R RM.D.R RS.D.R S', await chains());
  const wantB = ['EQ>PITCH>DELAY>REVERB', 'LESLIE>DELAY>REVERB', 'GRAPHIC EQ>DELAY', 'EQ>PITCH>DELAY', 'EQ>REVERB', 'RING MOD>DELAY>REVERB', 'RESONATOR>DELAY>REVERB', 'SAMPLING'];
  for (let c = 7; c >= 0; c--) { await p.click(`[data-chain="${c}"]`); check('blocks of chain ' + c, (await blocks()) === wantB[c], await blocks()); check('arrows of chain ' + c, (await p.$$('#chainView .carr')).length === wantB[c].split('>').length - 1); check('unit has chain ' + c, await until((c) => UNIT.edit[0x44] === c && UNIT.edit.join() === QVE.Editor.bytes.join(), c)); }
  check('picture above the buttons', await ev(() => document.querySelector('#chainView').getBoundingClientRect().bottom <= document.querySelector('#chainBtns').getBoundingClientRect().top));
  await p.click('.cblk[data-blk="DELAY"]'); check('click on a block opens the group', (await p.$$('[data-grp="DELAY"] .card')).length === 1 && await ev(() => document.querySelector('.cblk[data-blk="DELAY"]').classList.contains('on') && document.querySelector('#grpBtns [data-grp="DELAY"]').classList.contains('on')));
  await p.click('.cblk[data-blk="DELAY"]'); check('second click clears the field', (await p.$$('.gfield.empty')).length === 4);
  for (const g of ['EQ', 'PITCH', 'DELAY', 'REVERB', 'GATE']) await p.click(`#grpBtns [data-grp="${g}"]`); check('4 fields at most', (await p.$$('.gfield.filled')).length === 4 && !(await p.$('.gfield [data-p="gO"]')));
  await p.selectOption('[data-p="rT"]', '3'); check('type shown in the block', (await txt('.cblk[data-blk="REVERB"] .ct span')) === 'Hall 1'); check('Hall has no density', !(await p.$('[data-p="rDn"]')));

  /* every parameter of every chain and type against the table of the unit */
  const all = await ev(async () => {
    const { Q, Editor, Live, S } = QVE, out = { n: 0, single: 0, diff: [], ign: 0 }, flush = () => { while (Live.whole || Live.vals.size) Live.flush(); clearTimeout(Live.timer); Live.timer = null; };
    const test = (what) => { for (const p0 of Q.layout(Editor.bytes).groups.flatMap(g => g.ps)) for (const q of [0, 1, 0.37]) {
      const p = Q.layout(Editor.bytes).all.find(x => x.k === p0.k); if (!p || p.m || p.tap) continue;
      const v = p.o ? p.o[Math.round(q * (p.o.length - 1))][0] : Math.round(p.min + q * (p.max - p.min)), n = UNIT.edits; Editor.set(p, v); flush(); out.n++; if (UNIT.edits > n) out.single++;
      if (UNIT.edit.join() !== Editor.bytes.join() || Q.get(Editor.bytes, p) !== v) { out.diff.push(what + ' ' + p.k); Live.program(Editor.bytes, true); flush(); }
    } };
    for (let c = 0; c < 8; c++) { Editor.chain(c); flush(); test('chain ' + c);
      for (const k of ['pT', 'rT', 'mT', 'dT']) { const sel = Q.layout(Editor.bytes).all.find(x => x.k === k); if (!sel || !sel.m) continue; for (const [v] of sel.o) { Editor.set(sel, v); flush(); if (UNIT.edit.join() !== Editor.bytes.join()) out.diff.push('type ' + c + k + v); if (k === 'dT' && v === 3) { for (let i = 0; i < 8; i++) { Editor.tap(i); flush(); test('tap ' + i); } } else test('chain ' + c + ' ' + k + v); } }
    }
    out.ign = UNIT.ignored.length; out.first = UNIT.ignored[0]; return out;
  });
  check('all values arrive at the right place (' + all.n + ')', !all.diff.length, all.diff.slice(0, 20)); check('single values used (' + all.single + ')', all.single > all.n * 0.8, all); check('unit ignored nothing', all.ign === 0, all);

  /* ranges after random and chain changes */
  const rnd = await ev(() => { const { Q, Editor, S } = QVE, live = S.live, badv = []; S.live = false; for (let i = 0; i < 400; i++) { if (i % 3 === 0) Editor.chain(i % 8); Editor.random(i % 2 === 0); for (const p of Q.layout(Editor.bytes).all) { const v = Q.get(Editor.bytes, p); if (p.o ? !p.o.some(o => o[0] === v) : v < p.min || (v > p.max && !p.k.endsWith('d'))) badv.push([Editor.bytes[0x44], p.k, v]); } const sum = [[13, 24], [35, 36], [44, 45], [49, 50], [54, 55], [59, 60], [64, 65], [75, 76]].reduce((s, [a, b]) => s + Editor.bytes[a] * 256 + Editor.bytes[b], 0); if (Editor.bytes[0x44] === 3 && Editor.bytes[0x27] === 3 && sum > 1500) badv.push(['taps', sum]); } S.live = live; return badv; });
  check('random stays in range', !rnd.length, rnd.slice(0, 8));
  const keep = await ev(() => { const { Q, Editor, S } = QVE; S.model = 'orig'; Editor.load(Q.INIT, { type: 'new' }, false); let plus = 0; const mix = Editor.bytes.slice(0x45, 0x4B).join(), mod = Editor.bytes.slice(0x50, 0x78).join(); for (let i = 0; i < 60; i++) { Editor.random(true); if (Q.needsPlus(Editor.bytes)) plus++; } const r = plus === 0 && Editor.bytes[0x44] === 0 && mix === Editor.bytes.slice(0x45, 0x4B).join() && mod === Editor.bytes.slice(0x50, 0x78).join(); S.model = 'plus'; return r; }); check('random keeps chain, mix, modulation, name and model', keep);
  const back = await ev(() => { const { Q, Editor } = QVE; Editor.load(Q.INIT, { type: 'new' }, false); for (const c of [3, 2, 7, 5, 6, 1, 4, 0]) { Editor.chain(c); if (c === 3) { Editor.set(Q.layout(Editor.bytes).all.find(p => p.k === 'dT'), 3); } } return Q.layout(Editor.bytes).all.filter(p => Q.get(Editor.bytes, p) !== p.d).map(p => p.k); }); check('default values survive a tour through all chains', back.join() === 'dLt,dRt,rI1', back);     // 300 ms is the default of chains 2 and 3, chain 4 has only two reverb inputs

  /* mouse, keyboard, live, undo, A/B */
  await ev(() => { QVE.Editor.load(UNIT.programs[3], { type: 'new' }, true); }); await until(() => UNIT.edit.join() === UNIT.programs[3].join()); await ev(() => { QVE.UI.fields = [null, null, null, null]; QVE.UI.sig = ''; QVE.UI.editor(); UNIT.tx.length = 0; }); await p.click('#grpBtns [data-grp="REVERB"]');
  const sl = p.locator('[data-p="rDe"]'), box = await sl.boundingBox(); await p.mouse.move(box.x + 5, box.y + 8); await p.mouse.down(); await p.mouse.move(box.x + box.width / 2, box.y + 8, { steps: 25 }); await p.mouse.up();
  check('dragging sends single values', await until(() => UNIT.edit[0x39] >= 48 && UNIT.edit[0x39] <= 51 && UNIT.edit.join() === QVE.Editor.bytes.join()) && await ev(() => UNIT.tx.every(m => m.length === 12))); check('one undo step per drag', await ev(() => QVE.Editor.undoS.length === 1));
  await sl.press('ArrowRight'); await sl.press('End'); check('keyboard on a slider', await until(() => UNIT.edit[0x39] === 99)); await sl.dblclick(); check('double click = default', await until(() => UNIT.edit[0x39] === 50));
  check('marked as not saved', (await txt('#edDirty')).includes('nicht gesichert')); while (await p.isEnabled('#eUndo')) await p.click('#eUndo'); check('undo to the start', await until(() => UNIT.edit[0x39] === 3)); await p.keyboard.press('Control+y'); check('redo', await until(() => UNIT.edit[0x39] > 3));
  await p.click('#eCmp'); check('A/B plays the original', await until(() => UNIT.edit[0x39] === 3)); await p.click('#eCmp'); check('A/B back', await until(() => UNIT.edit[0x39] > 3));
  await p.click('[data-live="0"]'); await sleep(60); const n0 = await ev(() => UNIT.tx.length); await sl.press('Home'); await sleep(120); check('Live off sends nothing', await ev((n) => UNIT.tx.length === n, n0)); await p.click('[data-live="1"]'); check('Live on sends the program', await until(() => UNIT.edit[0x39] === 0));
  await p.fill('#edName', 'MEIN HALL Ä 12'); await p.press('#edName', 'Enter'); check('name, unknown characters become spaces', await until(() => QVE.Q.getName(UNIT.edit) === 'MEIN HALL   12'));

  /* programs in the unit */
  await p.click('#devGrid [data-prog="42"]'); await p.click('.modal .mf button:has-text("Abbrechen")'); check('unsaved edits: cancel keeps them', await ev(() => QVE.Editor.dirty)); await p.click('#devGrid [data-prog="42"]'); await btn('Verwerfen');
  check('click selects and loads', await until(() => UNIT.cur === 42 && QVE.Editor.name === 'PROG 42' && QVE.Editor.source.idx === 42)); check('program change sent', await ev(() => UNIT.tx.some(m => m.join() === '192,42'))); check('grid shows the name', (await txt('#devGrid [data-prog="42"] .nm')) === 'PROG 42'); check('source shown', (await txt('#edSource')) === 'GERÄT 42');
  await sl.press('End'); await p.click('#ePos'); check('position preselected', (await p.inputValue('#tgt')) === '42'); await p.selectOption('#tgt', '55'); await btn('Weiter'); check('confirmation names the position', (await txt('.modal .big')) === '→ 55'); await btn('Schreiben');
  check('stored and verified', await until(() => UNIT.programs[55][0x39] === 99 && !QVE.Transfer.active && !QVE.Editor.dirty && QVE.Editor.source.idx === 55)); check('other positions untouched', await ev(() => UNIT.programs[42][0x39] === 42 && UNIT.programs[54][0x39] === 54));
  await p.dblclick('#devGrid [data-prog="55"]'); await p.waitForSelector('#nameIn'); await p.fill('#nameIn', 'Neuer Name'); await btn('OK'); check('rename in the unit', await until(() => QVE.Q.getName(UNIT.programs[55]) === 'Neuer Name' && UNIT.programs[55][0x39] === 99 && !QVE.Transfer.active)); check('name in grid and editor', (await txt('#devGrid [data-prog="55"] .nm')) === 'Neuer Name' && await ev(() => QVE.Editor.name === 'Neuer Name' && !QVE.Editor.dirty));

  /* bank: read, open, insert, export, write */
  await ev(() => { UNIT.split = true; }); await p.click('#devMenu'); const f1 = await save(async () => { await p.click('.menu button:has-text("Alle 100")'); }), d1 = fs.readFileSync(f1); check('bank file 14708 bytes', d1.length === 14708, d1.length); check('answers in pieces are read', await ev(() => QVE.Names.list.every((n, i) => i === 55 || n === 'PROG ' + i)));
  await p.setInputFiles('#fileIn', f1); check('bank opened', await until(() => QVE.Sources.list.length === 1 && QVE.Sources.list[0].bank)); check('file = unit', await ev(() => QVE.Sources.list[0].programs.every((b, i) => b.join() === UNIT.programs[i].join())));
  const rows = () => ev(() => [...document.querySelectorAll('#srcList .prow-l')].map(e => +e.dataset.idx)), dev = () => ev(() => [...document.querySelectorAll('#devGrid button')].filter(b => !b.hidden).map(b => +b.dataset.prog));
  await p.fill('#srcFind input', 'prog 9'); const r9 = await rows(); check('search in files', r9.length > 0 && r9.join() === (await ev(() => QVE.Sources.list[0].programs.map((b, i) => [QVE.Q.getName(b), i]).filter(x => /prog.*9|9.*prog/i.test(x[0]) || (/prog/i.test(x[0]) && String(x[1]).startsWith('9'))).map(x => x[1]))).join() && (await txt('#srcFind .cnt')) === r9.length + ' von 100', r9); await p.fill('#srcFind input', 'qqq'); check('no match is said', !(await rows()).length && (await txt('#srcList')).includes('Kein Treffer')); await p.fill('#srcFind input', ''); check('empty search shows all', (await rows()).length === 100);
  await ev(() => { const { Q, Sources, Names } = QVE, A = Q.A, ed = (b, f) => { const c = b.slice(); f(c); return c; }; window.__s = [Sources.list[0].programs[44], Names.list.slice(), Names.fx.slice()]; Sources.list[0].programs[44] = ed(__s[0], c => { c[A.A_DLY] = 2; }); QVE.UI.files(); Names.set(33, ed(UNIT.programs[33], c => { c[A.A_DLY] = 2; })); Names.set(34, ed(UNIT.programs[34], c => { c[A.A_CFG] = 1; c[A.A_REV] = 4; })); QVE.UI.grid(); });
  for (const q of ['ping pong', 'Ping-Pong', 'pingpong']) { await p.fill('#devFind input', q); await p.fill('#srcFind input', q); check('search finds the delay type: ' + q, (await dev()).join() === '33' && (await rows()).join() === '44', [await dev(), await rows()]); }
  check('effects shown in both lists', /Ping-Pong Delay/.test(await txt('#devGrid [data-prog="33"] .fx')) && /Ping-Pong Delay/.test(await txt('#srcList .prow-l .fx'))); await p.fill('#srcFind input', ''); await p.fill('#devFind input', 'leslie reverse'); check('search by chain and reverb type', (await dev()).join() === '34', await dev());
  check('effects are kept in the browser', await ev(() => { const a = JSON.stringify(QVE.Names.fx); QVE.Names.fx = QVE.Names.fx.map(() => null); QVE.Names.load(); return JSON.stringify(QVE.Names.fx) === a && !a.includes('null'); })); await ev(() => { QVE.Sources.list[0].programs[44] = __s[0]; QVE.Names.list = __s[1]; QVE.Names.fx = __s[2]; QVE.UI.files(); });
  await ev(() => { const b = UNIT.programs[61].slice(); QVE.Q.setName(b, 'Grosse Halle'); QVE.Names.set(61, b); QVE.UI.grid(); }); await p.fill('#devFind input', 'halle GR'); check('search in the unit by name', (await dev()).join() === '61' && (await txt('#devFind .cnt')) === '1 von 100', await dev()); await p.fill('#devFind input', '61'); check('search in the unit by number', (await dev()).includes(61) && (await dev()).length <= 2, await dev()); await p.fill('#devFind input', ''); check('all programs again', (await dev()).length === 100); const cur0 = await ev(() => QVE.Dev.prog); await ev(() => { QVE.Dev.prog = 88; QVE.UI.grid(); }); check('current program is scrolled into view', await ev(() => { const r = document.querySelector('#devGrid button.cur').getBoundingClientRect(), g = document.querySelector('#devGrid').getBoundingClientRect(); return r.top >= g.top - 1 && r.bottom <= g.bottom + 1; })); await ev((c) => { QVE.Dev.prog = c; QVE.UI.grid(); }, cur0);
  await p.click('#srcList .prow-l[data-idx="9"]'); check('click loads into the edit buffer', await until(() => QVE.Q.getName(UNIT.edit) === 'PROG 9')); check('row marked', (await p.$$('#srcList .prow-l.cur')).length === 1);
  await p.click('#eInit'); await until(() => QVE.Editor.name === 'INIT'); await p.click('[data-act="insert"]'); await p.selectOption('#insPos', '11'); await btn('OK'); check('inserted', await ev(() => QVE.Q.getName(QVE.Sources.list[0].programs[11]) === 'INIT' && QVE.Sources.list[0].mod.has(11))); check('badge modified', (await p.$$('.badge.mod')).length === 1);
  const f2 = await save(() => p.click('[data-act="export"]')); check('exported bank', fs.readFileSync(f2).length === 14708 && !(await p.$$('.badge.mod')).length); const f3 = await save(() => p.click('#eExport')); check('exported program', path.basename(f3) === 'INIT.syx' && fs.readFileSync(f3).length === 155 && fs.readFileSync(f3)[6] === 100, path.basename(f3));
  await ev(() => { UNIT.split = false; UNIT.programs = UNIT.programs.map(() => new Array(128).fill(0)); UNIT.drop = { 20: 9 }; }); await p.click('[data-act="toDev"]'); check('warning before writing', (await txt('.modal .warnbox')).includes('100 Programme')); await btn('Schreiben');
  check('failed position reported', await p.waitForSelector('.modal .mf button:has-text("erneut")', { timeout: 40000 }).then(() => true, () => false) && (await txt('.modal .mb')).includes('20')); await ev(() => { UNIT.drop = {}; }); await btn('Diese erneut schreiben');
  check('bank complete after retry', await until(() => !QVE.Transfer.active && UNIT.programs.every((b, i) => b.join() === QVE.Sources.list[0].programs[i].join()), null, 15000));
  await ev(() => { UNIT.programs[0][5] ^= 1; }); await p.click('[data-act="toDev"]'); await btn('Schreiben'); await until(() => QVE.Transfer.active && UNIT.tx.length); await sleep(400); check('controls locked during a transfer', await p.isDisabled('#ePos')); await p.click('#progCancel'); check('cancel', await until(() => !QVE.Transfer.active)); check('nothing of the cancelled transfer goes on', await ev(async () => { const n = UNIT.tx.length; await new Promise(r => setTimeout(r, 300)); return UNIT.tx.length === n; }));
  fs.writeFileSync(path.join(tmp, 'x.syx'), Buffer.from([0xF0, 0x43, 0xF7])); await p.setInputFiles('#fileIn', path.join(tmp, 'x.syx')); check('foreign file refused', await until(() => [...document.querySelectorAll('.toast.err')].some(e => e.textContent.includes('keine Quadraverb')))); check('list unchanged', await ev(() => QVE.Sources.list.length === 1));
  await p.setInputFiles('#fileIn', f3); check('single program opened', await until(() => QVE.Sources.list.length === 2 && !QVE.Sources.list[1].bank)); await p.click('#srcList .prow-l[data-idx="0"]:visible'); await p.click('li.src.open .shead button'); check('source closed', await ev(() => QVE.Sources.list.length === 1));

  /* messages started on the unit */
  await ev(() => { QVE.Editor.load(QVE.Q.INIT, { type: 'new' }, false); const b = UNIT.edit = UNIT.programs[30].slice(); QVE.Q.setName(b, 'VOM GERAET'); UNIT.emit(UNIT.dump(100)); }); check('dump sent by the unit is loaded', await until(() => QVE.Editor.name === 'VOM GERAET')); await ev(() => UNIT.emit([0xC0, 77])); check('program change of the unit marks the grid', await ev(() => document.querySelector('#devGrid .cur').dataset.prog === '77')); check('and loads the program', await until(() => QVE.Editor.name === 'PROG 77' && QVE.Editor.source.idx === 77));
  await ev(() => { QVE.Editor.rename('X'); UNIT.emit(UNIT.dump(30)); }); check('unsaved edits are not overwritten', await ev(() => QVE.Editor.name === 'X')); await sleep(400);
  await ev(() => { UNIT.edit = UNIT.programs[31].slice(); UNIT.emit([0xC0, 31]); }); await sleep(300); check('nor by a program change', await ev(() => QVE.Editor.name === 'X' && UNIT.edit[0x39] === 31));
  await ev(() => { const { Q, Editor } = QVE; Editor.set(Q.layout(Editor.bytes).all.find(p => p.k === 'rDe'), 12); }); check('next change then sends the whole program', await until(() => UNIT.edit[0x39] === 12 && UNIT.edit.join() === QVE.Editor.bytes.join()));
  await ev(() => { const { Q, Editor } = QVE; UNIT.tx.length = 0; Editor.set(Q.layout(Editor.bytes).all.find(p => p.k === 'rDe'), 13); }); check('and single values after that', await until(() => UNIT.edit[0x39] === 13) && await ev(() => UNIT.tx.length === 1 && UNIT.tx[0].length === 12));

  /* no answer */
  await ev(() => { UNIT.mute = true; }); await p.click('#btnTest'); check('no answer: status and hint', await until(() => document.querySelector('#statusTxt').textContent === 'Keine Antwort' && document.querySelector('#banner').textContent.includes('SYSEX ENABLE'))); await ev(() => { UNIT.mute = false; }); await p.click('#btnTest'); check('answer clears the hint', await until(() => !document.querySelector('#banner').textContent && document.querySelector('#statusTxt').textContent === 'Quadraverb verbunden'));

  /* no notes: neither computer keyboard nor any control */
  await ev(() => { document.activeElement.blur(); UNIT.tx.length = 0; }); for (const k of 'asdfghjkwetyuzx1') await p.keyboard.press(k); await sleep(80); check('computer keyboard sends nothing', await ev(() => UNIT.tx.length === 0));

  /* tempo and note values of the delay times; the unit only gets ms (addresses 42/43 left or mono, 45/46 right, tap 1 in 13/24, tap 2 in 35/36) */
  const model0 = await ev(() => { const m = QVE.S.model; QVE.S.model = 'plus'; return m; }), show = (c, type) => ev(([c, type]) => { const { Q, Editor, UI } = QVE, b = Q.INIT.slice(); Editor.load(b, { type: 'new' }, true); if (c) Editor.chain(c); Editor.set(Q.layout(Editor.bytes).all.find(p => p.k === 'dT'), type); UI.fields = ['DELAY', null, null, null]; UI.sig = ''; UI.editor(); }, [c, type]);
  const word = (x, y) => ev(([x, y]) => UNIT.edit[x] * 256 + UNIT.edit[y], [x, y]), same = () => until(() => UNIT.edit.join() === QVE.Editor.bytes.join() && !QVE.Live.timer), note = (k) => p.$eval(`[data-note="${k}"]`, e => e.selectedOptions[0].textContent), pick = async (k, n) => { await p.selectOption(`[data-note="${k}"]`, { label: n }); await same(); }, tempo = async (v) => { await p.fill('#bpm', String(v)); await p.press('#bpm', 'Enter'); await same(); };
  await show(3, 0); await same(); check('tempo field with 120 BPM', (await p.inputValue('#bpm')) === '120'); check('300 ms is no note value', (await note('dLt')) === '–'); await ev(() => { UNIT.tx.length = 0; });
  const want120 = { '1/2.': 1500, '1/2': 1000, '1/2T': 667, '1/4.': 750, '1/4': 500, '1/4T': 333, '1/8.': 375, '1/8': 250, '1/8T': 167, '1/16.': 188, '1/16': 125, '1/16T': 83 }, got = {}; for (const n in want120) { await pick('dLt', n); got[n] = (await note('dLt')) === n ? await word(42, 43) : 'select'; }
  check('note values at 120 BPM in the unit', JSON.stringify(got) === JSON.stringify(want120), got); check('sent as single values', await ev(() => UNIT.tx.length === 12 && UNIT.tx.every(m => m.length === 12))); check('1/1 = 2000 ms is too long: grey', await p.$eval('[data-note="dLt"] option:nth-child(2)', o => o.textContent === '1/1' && o.disabled));
  await pick('dLt', '1/8'); await tempo(100); check('delay follows the tempo', (await word(42, 43)) === 300 && (await note('dLt')) === '1/8'); await tempo('127.5'); check('decimals: 127.5 BPM', (await word(42, 43)) === 235 && (await note('dLt')) === '1/8', await word(42, 43)); for (let i = 0; i < 40; i++) await p.press('#bpm', 'ArrowUp'); await p.press('#bpm', 'Enter'); await tempo(120); check('no drift after many steps', (await word(42, 43)) === 250);
  await p.press('[data-p="dLt"]', 'ArrowRight'); await same(); check('slider leaves the note value', (await note('dLt')) === '–' && (await word(42, 43)) === 251); await tempo(90); check('then the tempo changes nothing', (await word(42, 43)) === 251); await tempo(120);
  await pick('dLt', '1/2.'); const n1 = await ev(() => QVE.Editor.undoS.length); await tempo(100); check('too long after a tempo change: value stays, hint', (await word(42, 43)) === 1500 && await until(() => [...document.querySelectorAll('.toast')].some(e => e.textContent.includes('100 BPM') && e.textContent.includes('1500'))) && await ev(n => QVE.Editor.undoS.length === n, n1) && (await p.inputValue('#bpm')) === '100');
  await tempo(5); check('lower limit 40', (await p.inputValue('#bpm')) === '40'); await tempo(999); check('upper limit 300', (await p.inputValue('#bpm')) === '300'); await p.fill('#bpm', ''); await p.press('#bpm', 'Enter'); check('empty: tempo stays', (await p.inputValue('#bpm')) === '300'); await tempo(120);
  await pick('dLt', '1/8'); await sleep(1250); await pick('dLt', '1/4'); await tempo(140); await ev(() => { document.activeElement.blur(); }); await p.click('#eUndo'); await same(); check('undo of the tempo change gives the old time', (await word(42, 43)) === 500); await tempo(120); check('a time without note value is not caught by a passing tempo', (await note('dLt')) === '–'); await tempo(100); check('and stays', (await word(42, 43)) === 500); await tempo(120); await pick('dLt', '1/4'); check('same value can be chosen as note', (await note('dLt')) === '1/4'); await tempo(125); check('and follows again', (await word(42, 43)) === 480); await tempo(120);
  await ev(() => { const { Editor } = QVE, b = Editor.bytes.slice(); Editor.load(b, { type: 'new' }, true); }); check('note value recognized in a loaded program', (await note('dLt')) === '1/4'); check('tempo is kept in the browser, not in the program', await ev(() => JSON.parse(localStorage.getItem('quadraverb.settings')).bpm === 120));
  await p.dblclick('[data-note="dLt"]'); check('double click on the list does not reset', (await word(42, 43)) === 500);
  await show(0, 1); await pick('dLt', '1/8.'); await pick('dRt', '1/8'); check('stereo: left and right', (await word(42, 43)) === 375 && (await word(45, 46)) === 250); await tempo(100); check('stereo: only what fits follows (400 ms at most)', (await word(42, 43)) === 375 && (await word(45, 46)) === 300, [await word(42, 43), await word(45, 46)]); await tempo(150); check('stereo: the fitting side goes on', (await word(45, 46)) === 200 && (await note('dRt')) === '1/8');
  await tempo(120); await show(3, 3); await pick('t0d', '1/8'); await ev(() => QVE.Editor.tap(1)); await pick('t1d', '1/8T'); check('multi tap: value of each tap', (await word(13, 24)) === 250 && (await word(35, 36)) === 167, [await word(13, 24), await word(35, 36)]); await tempo(150); check('multi tap: all taps follow', (await word(13, 24)) === 200 && (await word(35, 36)) === 133 && (await word(44, 45)) === 100, [await word(13, 24), await word(35, 36), await word(44, 45)]);
  const tapsAt = () => ev(() => [[13, 24], [35, 36], [44, 45], [49, 50], [54, 55], [59, 60], [64, 65], [75, 76]].map(([x, y]) => UNIT.edit[x] * 256 + UNIT.edit[y]).join()), t150 = await tapsAt(); await tempo(60); check('multi tap: more than 1500 ms together is refused', (await tapsAt()) === t150, [t150, await tapsAt()]);
  await tempo(120); await show(7, 0).catch(() => {}); await ev(() => { const { Q, Editor, UI } = QVE; Editor.load(Q.INIT, { type: 'new' }, true); Editor.chain(7); UI.fields = ['DELAY', null, null, null]; UI.sig = ''; UI.editor(); }); check('no tempo in the sampling chain', !(await p.$('#bpm'))); check('only valid messages', await ev(() => !UNIT.ignored.length), await ev(() => UNIT.ignored[0]));
  await ev((m) => { QVE.S.model = m; QVE.Editor.load(QVE.Q.INIT, { type: 'new' }, true); }, model0);

  /* settings, language, layout */
  await p.click('#btnSettings'); check('settings show the steps on the unit', (await txt('.modal')).includes('SYSEX ENABLE: ON')); await p.click('.modal summary'); await p.fill('#set_settle', '9999'); await btn('OK'); check('settings are limited', await ev(() => QVE.S.settle === 2000)); await ev(() => { QVE.S.settle = 50; });
  await p.click('[data-lang="en"]'); check('English', (await txt('[data-t="files"]')) === 'Files' && (await txt('#eRndM')) === 'Random mild'); check('no raw text keys', await ev(() => ![...document.querySelectorAll('[data-t]')].some(e => !e.textContent || e.textContent === e.dataset.t && e.dataset.t !== 'export'))); await p.click('[data-lang="de"]');
  await ev(() => { QVE.Editor.dirty = false; });
  for (const [w, hh] of [[1440, 900], [1280, 800], [1024, 768]]) { await p.setViewportSize({ width: w, height: hh }); for (let c = 0; c < 8; c++) { await ev((c) => { QVE.Editor.chain(c); QVE.UI.fields = QVE.UI.lay.groups.slice(0, 4).map(g => g.id).concat([null, null, null, null]).slice(0, 4); QVE.UI.sig = ''; QVE.UI.editor(); }, c);
    const o = await ev(() => { const r = []; if (document.documentElement.scrollWidth > innerWidth) r.push('page'); for (const s of ['#chainView', '#chainBtns', '#grpBtns', '#edHead', '#grpFields', '#topbar', '#devGrid', '#devGrid .nm']) { const e = document.querySelector(s); if (e.scrollWidth > e.clientWidth + 1) r.push(s); } document.querySelectorAll('.cblk b,.nl span,.nl').forEach(b => { if (b.scrollWidth > b.clientWidth + 1) r.push(b.textContent); }); return r; }); check(`layout ${w} chain ${c}`, !o.length, o); } }

  /* real programs, if a bank file was given */
  if (process.argv[2]) { await p.setInputFiles('#fileIn', process.argv[2]); await until(() => QVE.Sources.list[QVE.Sources.list.length - 1].programs.length > 1); const r = await ev(() => { const { Q, Sources } = QVE, l = Sources.list[Sources.list.length - 1].programs, out = []; l.forEach((b, i) => { for (const p of Q.layout(b).all) { const v = Q.get(b, p); if (p.o ? !p.o.some(o => o[0] === v) : v < p.min || v > p.max) out.push(Q.code(i) + ' ' + Q.getName(b).trim() + ' chain ' + b[0x44] + ' ' + p.n + '=' + v); } }); return { n: l.length, out }; }); console.log('real programs: ' + r.n + ', values outside the documented range: ' + r.out.length); r.out.slice(0, 30).forEach(x => console.log('   ' + x)); }

  await second; check('no script errors', !errs.length, errs); check('no network access', !net.length, net);
  await browser.close(); fs.rmSync(tmp, { recursive: true, force: true }); console.log(`${ok} of ${ok + bad.length} checks passed`); process.exit(bad.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });

/* ---------- edit buffer, program memory, ROM: own window, own unit ---------- */
async function structure(browser) {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, acceptDownloads: true }), errs = []; await ctx.addInitScript(fakeUnit); await ctx.addInitScript('document.addEventListener("DOMContentLoaded",()=>{(' + fillUnit + ')()})');
  const p = await ctx.newPage(); p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept()); const ev = (f, a) => p.evaluate(f, a), txt = (s) => p.textContent(s), until = (f, a, ms = 15000) => p.waitForFunction(f, a, { timeout: ms }).then(() => true, () => false);
  const btn = (t) => p.click(`.modal .mf button:has-text("${t}")`), title = (t) => until((t) => { const e = document.querySelector('.modal h3'); return !!e && e.textContent === t; }, t), idle = () => until(() => !QVE.Transfer.active && !document.querySelector('.modal'));
  const file = async (go) => { const [d] = await Promise.all([p.waitForEvent('download'), go()]); return fs.readFileSync(await d.path()); }, mem = () => ev(() => JSON.stringify(UNIT.programs)), rows = () => p.$$eval('#romGrid .rrow', l => l.filter(e => !e.hidden).map(e => +e.dataset.rom));
  const ready = async () => { await until(() => window.QVE && QVE.Dev.alive); await ev(() => { QVE.S.settle = -60; }); };       // no pauses after writing: the simulated unit is fast
  await p.goto(FILE); await ready(); await until(() => QVE.Editor.name === 'EDITBUF');

  /* edit buffer */
  const buf = async () => [await txt('#bufName'), await txt('#bufSrc'), await txt('#bufState')].join('|'), waitBuf = (w) => until((w) => ['#bufName', '#bufSrc', '#bufState'].map(s => document.querySelector(s).textContent).join('|') === w, w);
  check('edit buffer after start', (await buf()) === 'EDITBUF|EDIT-BUFFER|● im Gerät', await buf()); await p.click('#devGrid [data-prog="42"]'); check('edit buffer names the program', await waitBuf('PROG 42|GERÄT 42|● im Gerät'), await buf());
  await p.click('[data-live="0"]'); await p.fill('#edName', 'ANDERS'); await p.press('#edName', 'Enter'); check('Live off: only in the editor', (await buf()) === 'ANDERS|GERÄT 42|○ nur im Editor' && (await txt('#bufFx')).endsWith('geändert'), await buf());
  await p.click('#bufGet'); await btn('Verwerfen'); check('get from the unit', await waitBuf('PROG 42|EDIT-BUFFER|● im Gerät'), await buf()); await p.click('[data-live="1"]');
  await p.fill('#edName', 'NEU'); await p.press('#edName', 'Enter'); await p.click('#bufStore'); await p.selectOption('#tgt', '99'); await btn('Weiter'); await btn('Schreiben'); check('store from the edit buffer', await until(() => QVE.Q.getName(UNIT.programs[99]).trim() === 'NEU') && await idle() && (await buf()) === 'NEU|GERÄT 99|● im Gerät', await buf());

  /* built-in list */
  const crypto = require('crypto'), base = await ev(() => QVE.Rom.base); check('built-in list unchanged', crypto.createHash('sha256').update(Buffer.from(base.flat())).digest('hex') === '6ac4cc5e50e2a50780443997f21bceb779be5e00df33d32c284db849332333fa');
  check('two tabs, program memory first', (await p.$$eval('#tabSeg button', l => l.map(e => e.textContent).join('|'))) === 'Programmspeicher 00–99|ROM 00–89' && !(await p.isVisible('#romGrid')) && !(await p.isVisible('#romBar')));
  await p.click('[data-tab="rom"]'); check('ROM tab', (await p.isVisible('#romGrid')) && !(await p.isVisible('#devGrid')) && (await rows()).length === 90); check('ROM 06 is the ping-pong delay', (await txt('[data-rom="6"] .nm')) === 'PINGPONG DELAY' && (await txt('[data-rom="6"] .fx')) === 'Graphic EQ · Ping-Pong Delay');
  check('Original: 80–89 cannot be loaded', (await p.$$('#romGrid .rmain:disabled')).length === 10 && (await p.$$('#romGrid .rto')).length === 80 && (await txt('[data-rom="89"] .nm')) === 'DEMO CONFIG' && await ev(() => QVE.Rom.list().slice(0, 80).every(b => !QVE.Q.needsPlus(b)))); check('says where the list comes from', (await txt('#romSrc')).includes('Software 2.x') && (await txt('#romAll')) === 'Alle 80 → 00–79…');
  await p.click('[data-model="plus"]'); check('Plus: all 90', (await p.$$('#romGrid .rto')).length === 90 && (await txt('[data-rom="85"] .nm')) === 'SAMPLING QV'); await p.click('[data-model="orig"]');
  await p.fill('#devFind input', 'ping pong'); const pp = await ev(() => QVE.Rom.list().map((b, i) => b && b[0x27] === 2 && b[0x44] !== 4 ? i : -1).filter(i => i >= 0)); check('search in the ROM', pp.includes(6) && (await rows()).join() === pp.join() && (await txt('#devFind .cnt')) === pp.length + ' von 90', await rows()); await p.fill('#devFind input', 'zzz'); check('no match is said in the ROM', (await txt('#romGrid .nohit')) === 'Kein Treffer' && !(await rows()).length); await p.fill('#devFind input', 'pingpong'); await p.press('#devFind input', 'Enter'); check('Enter loads the first match', await waitBuf('PINGPONG DELAY|ROM 06|● im Gerät'), await buf()); await p.fill('#devFind input', '');

  /* ROM -> edit buffer, ROM -> one position, ROM -> all */
  let before = await mem(); await p.click('[data-rom="13"] .rmain'); check('click loads into the edit buffer only', await until(() => UNIT.edit.join() === QVE.Rom.base[13].join()) && (await mem()) === before && (await p.$$eval('.rrow.cur', l => l.map(e => e.dataset.rom).join())) === '13');
  await p.click('[data-rom="6"] .rto'); check('same number preselected', (await p.inputValue('#tgt')) === '6'); await p.selectOption('#tgt', '20'); await btn('Weiter'); check('names both', (await txt('.modal .mb')).includes('PINGPONG DELAY') && (await txt('.modal .big')) === '→ 20'); await btn('Abbrechen'); check('cancel writes nothing', (await mem()) === before);
  await p.click('[data-rom="6"] .rto'); await p.selectOption('#tgt', '20'); await btn('Weiter'); await btn('Schreiben'); await until(() => UNIT.programs[20].join() === QVE.Rom.base[6].join()); await idle(); check('one position overwritten', await ev((o) => JSON.parse(o).every((b, i) => i === 20 ? UNIT.programs[20].join() === QVE.Rom.base[6].join() : b.join() === UNIT.programs[i].join()), before)); check('edit buffer untouched', (await buf()).startsWith('SMALL HALL|ROM 13')); check('name in the program memory', (await txt('#devGrid [data-prog="20"] .nm')) === 'PINGPONG DELAY');
  await p.click('[data-tab="mem"]'); await p.click('#devGrid [data-prog="21"]'); await waitBuf('PROG 21|GERÄT 21|● im Gerät'); await p.click('[data-tab="rom"]'); await p.click('[data-rom="6"] .rto'); await p.selectOption('#tgt', '21'); await btn('Weiter'); await btn('Schreiben'); check('current program overwritten: loaded again', await waitBuf('PINGPONG DELAY|GERÄT 21|● im Gerät'), await buf());
  before = await mem(); await p.click('#romAll'); check('warning before overwriting', (await txt('.modal .warnbox')).includes('00–79') && (await txt('.modal .big')) === '→ 00–79'); await btn('Abbrechen'); check('all: cancel writes nothing', (await mem()) === before); await p.click('#romAll'); const s1 = await file(() => btn('Erst alles sichern')); check('backup, then back to the question', s1.length === 14708 && await title('Programmspeicher aus dem ROM überschreiben') && (await mem()) === before);
  await btn('Schreiben'); await until(() => UNIT.programs[79].join() === QVE.Rom.base[79].join()); await idle(); check('00–79 from ROM, 80–99 as before', await ev((o) => { const l = JSON.parse(o); return UNIT.programs.every((b, i) => b.join() === (i < 80 ? QVE.Rom.base[i] : l[i]).join()); }, before)); check('editor shows the new program', await waitBuf('RICH CHAMBER|GERÄT 21|● im Gerät'), await buf());

  /* ROM of the user's unit: back up, RECALL ALL 90 on the unit, read, write back */
  await ev(() => { const { Q } = QVE; UNIT.programs.forEach((b, i) => { Q.setName(b, 'MEIN ' + i); b[0x39] = i; }); UNIT.rom = QVE.Rom.base.map((b, i) => { const c = Q.INIT.slice(); Q.setName(c, 'ORIG ' + i); c[0x39] = 99 - i; return c; }); UNIT.recall = () => UNIT.rom.forEach((b, i) => { UNIT.programs[i] = b.slice(); }); }); before = await mem();
  const start = async () => { await p.click('#romRead'); await title('ROM des Geräts einlesen'); const f = await file(() => btn('Sichern und starten')); await title('Jetzt am Quadraverb'); return f; };
  const s2 = await start(); check('ROM: backup file holds the programs', s2.length === 14708 && await ev(([d, o]) => JSON.stringify(QVE.Q.parseFile(Uint8Array.from(d)).items.map(x => x.bytes)) === o, [[...s2], before])); check('ROM: backup in the browser too', await ev(() => !!localStorage.getItem('quadraverb.backup'))); check('ROM: steps on the unit', (await txt('.modal .mb')).includes('RECALL ALL 90'));
  await ev(() => UNIT.recall()); await btn('Erledigt, einlesen'); check('ROM: read', await until(() => QVE.Rom.own && !QVE.Backup.list, null, 20000) && await idle() && await ev(() => JSON.stringify(QVE.Rom.own) === JSON.stringify(UNIT.rom))); check('ROM: programs written back', (await mem()) === before && !(await ev(() => localStorage.getItem('quadraverb.backup')))); check('ROM: own names, all 90 loadable', (await txt('[data-rom="89"] .nm')) === 'ORIG 89' && (await p.$$('#romGrid .rto')).length === 90 && (await txt('#romSrc')).startsWith('Aus deinem Gerät') && (await txt('#romAll')) === 'Alle 90 → 00–89…'); check('ROM: list of the program memory is right', await ev(() => QVE.Names.list.every((n, i) => n.trim() === 'MEIN ' + i)));
  await p.reload(); await ready(); await ev((o) => { UNIT.rom = QVE.Rom.own.map(b => b.slice()); UNIT.recall = () => UNIT.rom.forEach((b, i) => { UNIT.programs[i] = b.slice(); }); UNIT.programs = JSON.parse(o); }, before); check('own ROM and tab are kept', (await txt('[data-rom="0"] .nm')) === 'ORIG 0' && await p.isVisible('#romGrid'));
  await start(); await ev(() => UNIT.recall()); await btn('Abbrechen'); check('cancel after the recall: programs written back', await until(() => !QVE.Backup.list) && await idle() && (await mem()) === before);
  await start(); await btn('Erledigt, einlesen'); check('no recall is noticed', await until(() => { const e = document.querySelector('.modal .mb'); return !!e && e.textContent.includes('nicht geändert'); })); await btn('Nicht übernehmen'); check('and not taken over', await until(() => !QVE.Backup.list) && await idle() && (await mem()) === before && await ev(() => QVE.Q.getName(QVE.Rom.own[0]).trim() === 'ORIG 0'));
  await start(); await ev(() => { UNIT.recall(); UNIT.drop = { 5: 99 }; }); await btn('Erledigt, einlesen'); await title('Übertragung unvollständig'); check('failed position is named', (await txt('.modal .mb')).includes('05')); await btn('Schließen'); check('backup stays, with a hint', await ev(() => !!localStorage.getItem('quadraverb.backup') && document.querySelector('#banner').textContent.includes('zurückgeschrieben')));
  const rest = await mem(); await p.reload(); await ready(); await ev((o) => { UNIT.programs = JSON.parse(o); }, rest); check('hint after a restart', (await txt('#banner')).includes('zurückgeschrieben')); await p.click('#devMenu'); check('no second reading before that', await p.isDisabled('.menu button:has-text("ROM einlesen")')); await p.click('.menu button:has-text("zurückschreiben")'); check('written back from the menu', await until(() => !QVE.Backup.list) && await idle() && (await mem()) === before && !(await txt('#banner')) && !(await ev(() => localStorage.getItem('quadraverb.backup'))));
  await p.click('#devMenu'); await p.click('.menu button:has-text("Eingelesenes ROM entfernen")'); check('back to the built-in list', (await txt('[data-rom="0"] .nm')) === 'EQ+CRS+DLY+RVB' && !(await ev(() => localStorage.getItem('quadraverb.rom'))));

  /* layout and language */
  for (const lang of ['en', 'de']) { await p.click(`[data-lang="${lang}"]`); for (const [w, hh] of [[1440, 900], [1280, 800], [1024, 768]]) { await p.setViewportSize({ width: w, height: hh }); for (const tab of ['mem', 'rom']) { await p.click(`[data-tab="${tab}"]`); if (tab === 'rom') await p.click('[data-rom="54"] .rmain'); const o = await ev(() => [...document.querySelectorAll('#devPanel, #bufBox, #bufName, #bufState, #tabSeg button, #romBar button, #devPanel .bb button, #romGrid, #romGrid .nm, #romGrid .rrow')].filter(e => e.offsetParent && e.scrollWidth > e.clientWidth + 1).map(e => e.id || e.className || e.textContent)); check(`layout right side ${lang} ${w} ${tab}`, !o.length && (await p.$eval(tab === 'rom' ? '#romGrid' : '#devGrid', e => e.clientHeight)) > 250, o); } } }
  check('no script errors (structure)', !errs.length, errs); await ctx.close();
}
function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }
