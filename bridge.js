// 학회 지도, 논문 타임머신, 논문필기를 잇는 공용 코드. index.html과 timeline.html이 함께 쓴다.
window.Bridge = (() => {
  'use strict';
  const NOTES = 'http://127.0.0.1:8796';
  // 논문필기는 내 컴퓨터에서 허브를 켰을 때만 있다. github.io 같은 곳에서는 관련 단추를 모두 감춘다
  const local = location.host === '127.0.0.1:8793';
  // 학회 지도의 주제를 타임머신의 분야로 옮길 때 쓰는 표
  const LANE = { asr: 'audio', tts: 'audio', spk: 'audio', aud: 'audio', med: 'sci', sci: 'sci', '3d': 'cv', vid: 'cv', low: 'cv', rec: 'cv', vla: 'robot', man: 'robot', leg: 'robot', nav: 'robot', ctl: 'robot', hw: 'robot', uav: 'robot', hri: 'robot', drv: 'robot', mm: 'mm', gen: 'gen', rl: 'rl', agent: 'agent', llm: 'train', safe: 'train', the: 'train', gts: 'train', rep: 'train' };
  const get = (k, v) => { try { return JSON.parse(localStorage.getItem('pt.' + k)) ?? v; } catch { return v; } };
  const set = (k, v) => localStorage.setItem('pt.' + k, JSON.stringify(v));
  const norm = s => String(s || '').normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');

  /** 논문 쪽 주소에서 공개 PDF 주소를 만든다. 자동으로 받을 수 없는 곳은 빈 글을 돌려준다. */
  function pdfOf(u) {
    u = String(u || '').replace(/^https:\/\//, '');
    let m;
    if (m = u.match(/^aclanthology\.org\/([\w.-]+)\/?$/)) return `https://aclanthology.org/${m[1]}.pdf`;
    if (m = u.match(/^proceedings\.iclr\.cc\/paper_files\/paper\/(\d{4})\/hash\/([0-9a-f]{32})-Abstract-Conference\.html$/)) return `https://proceedings.iclr.cc/paper_files/paper/${m[1]}/file/${m[2]}-Paper-Conference.pdf`;
    if (m = u.match(/^proceedings\.mlr\.press\/(v\d+)\/([\w-]+)\.html$/)) return `https://raw.githubusercontent.com/mlresearch/${m[1]}/main/assets/${m[2]}/${m[2]}.pdf`;
    if (m = u.match(/^papers\.miccai\.org\/(miccai-\d{4})\/\d+-Paper(\d+)\.html$/)) return `https://papers.miccai.org/${m[1]}/paper/${m[2]}_paper.pdf`;
    if (m = u.match(/^(www\.isca-archive\.org\/\w+\/\w+|www\.roboticsproceedings\.org\/rss\d+\/p\d+)\.html$/)) return `https://${m[1]}.pdf`;
    return '';
  }
  async function call(path, body) {
    const r = await fetch(NOTES + path, body ? { method: 'POST', headers: { 'X-App': 'paper-notes' }, body: JSON.stringify(body) } : {});
    if (!r.ok) throw Error(r.status);
    return r.json();
  }
  /** 논문필기 서재의 논문. 꺼져 있으면 null */
  const docs = async () => local ? call('/api/status').catch(() => null) : null;
  const setStatus = (doc, s) => call('/api/status', { doc, s }).catch(() => { });
  /** 논문필기 창으로 연다. 이미 서재에 있으면 그 논문을, 없으면 받아서 연다. */
  async function openNote(p) {
    const L = await docs();
    if (!L) throw Error('off');
    const d = L.find(x => x.status?.tl === p.id);
    const arxiv = /^\d{4}\.\d{4,5}$/.test(p.id) ? p.id : undefined;
    await call('/api/window', d ? { doc: d.id } : { tl: p.id, t: p.t, arxiv, pdf: arxiv ? undefined : pdfOf(p.u) || undefined });
    return !!(d || arxiv || pdfOf(p.u));
  }
  /** 학회 논문을 타임머신의 "읽을 것"에 넣는다 */
  function addToTimeline(p) {
    const added = get('added', []), my = get('my', {});
    if (!added.some(x => x.id === p.id)) { added.push({ ...p, own: 1 }); set('added', added); }
    if (!my[p.id]?.s) { my[p.id] = { ...my[p.id], s: 1 }; set('my', my); }
  }
  return { local, NOTES, LANE, get, set, norm, pdfOf, docs, setStatus, openNote, addToTimeline };
})();
