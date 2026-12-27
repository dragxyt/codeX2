const h = htm.bind(React.createElement), { useState, useRef, useEffect } = React;

/* ---------- storage and accounts (kept on this device) ---------- */
let memory = null;
const loadDB = () => { if (memory) return memory; try { memory = JSON.parse(localStorage.getItem('codestep')) } catch (e) {} return memory = memory || { users: {}, current: null, guest: null } };
const saveDB = () => { try { localStorage.setItem('codestep', JSON.stringify(memory)) } catch (e) {} };
const fresh = () => ({ topics: {}, challenges: {}, days: [], files: [{ name: 'main.py', code: '' }], active: 0, chapter: 0 });
const hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
async function hashPass(pass, salt) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(pass), 'PBKDF2', false, ['deriveBits']);
  return hex(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: new TextEncoder().encode(salt), iterations: 100000 }, key, 256));
}

/* ---------- streak and progress ---------- */
const dayKey = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const daysAgo = n => { const d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() - n); return dayKey(d) };
function streakOf(days) {
  const set = new Set(days); let i = set.has(daysAgo(0)) ? 0 : 1, n = 0;
  while (set.has(daysAgo(i))) { n++; i++ }
  return n;
}
function bestOf(days) {
  let best = 0, run = 0, prev = null;
  [...new Set(days)].sort().forEach(k => { const t = Date.parse(k); run = prev !== null && Math.round((t - prev) / 864e5) === 1 ? run + 1 : 1; prev = t; best = Math.max(best, run) });
  return best;
}
const TOTAL = CHAPTERS.reduce((s, c) => s + c.topics.length + 1, 0);
const doneIn = (d, i) => CHAPTERS[i].topics.filter((t, j) => d.topics[i + '.' + j]).length + (d.challenges[i] ? 1 : 0);
const percent = d => Math.round(CHAPTERS.reduce((s, c, i) => s + doneIn(d, i), 0) / TOTAL * 100);
const xpOf = d => Object.keys(d.topics).length * 10 + Object.keys(d.challenges).length * 30;

/* ---------- Python runner ---------- */
let worker, readyState = 'loading', onState = () => {}, pending = null, runId = 0;
function startWorker() {
  readyState = 'loading'; onState(readyState);
  try { worker = new Worker('py-worker.js') } catch (e) { readyState = 'failed'; onState(readyState); return }
  worker.onmessage = e => {
    if (e.data.ready) { readyState = 'ready'; onState(readyState); if (pending) pending.arm() }
    else if (e.data.failed) fail();
    else if (pending && e.data.id === pending.id) { clearTimeout(pending.timer); const p = pending; pending = null; p.done(e.data.result) }
  };
  worker.onerror = fail;
  function fail() { readyState = 'failed'; onState(readyState); if (pending) { const p = pending; pending = null; p.done(stopped('RunnerError', 'Python could not load')) } }
}
const stopped = (type, msg) => ({ out: '', trace: [], checks: [], need: null, error: { type, msg, line: null } });
function runPy(job) {
  return new Promise(done => {
    if (readyState === 'failed') startWorker();
    const id = ++runId;
    pending = { id, done, arm: () => { pending.timer = setTimeout(() => { worker.terminate(); const p = pending; pending = null; startWorker(); p.done(stopped('TimeoutError', 'the program ran for too long')) }, 8000) } };
    if (readyState === 'ready') pending.arm();
    worker.postMessage({ ...job, id });
  });
}
function explain(e) {
  const at = e.line ? `On line ${e.line}, ` : '';
  const q = (e.msg.match(/'([^']*)'/) || [])[1];
  const m = {
    NameError: `\`${q}\` is used before it was created. Check the spelling and give it a value on an earlier line.`,
    UnboundLocalError: 'a variable is used inside a function before it gets a value there.',
    SyntaxError: /never closed|unterminated/.test(e.msg) ? 'a quote or bracket was opened but never closed.' : /expected ':'/.test(e.msg) ? 'a colon `:` is missing at the end.' : 'Python could not read this line. Look for a missing or extra symbol.',
    IndentationError: 'the spacing at the start of the line is off. Indent lines that sit under a line ending in a colon.',
    TypeError: 'two kinds of values do not work together here, or a function got the wrong inputs.',
    ValueError: 'a value has the right type but cannot be used, such as turning letters into a number.',
    IndexError: 'you asked for a position that does not exist. Counting starts at 0.',
    KeyError: 'that key is not in the dictionary.',
    ZeroDivisionError: 'something is divided by zero, which has no answer.',
    AttributeError: 'that object does not have the property or method you used.',
    ModuleNotFoundError: `there is no module called \`${q}\`. To import your own tab, use its name without .py.`,
    FileNotFoundError: 'that file does not exist yet. Write it before you read it.',
    TimeoutError: 'your program kept running and was stopped. Does your loop ever reach a point where it ends?',
    RunnerError: 'Python could not start. Reload the page and try again.'
  }[e.type] || e.msg;
  return at ? at + m : m[0].toUpperCase() + m.slice(1);
}

/* ---------- small pieces ---------- */
const inline = t => t.split('`').map((p, i) => i % 2 ? h`<code key=${i}>${p}</code>` : p);
function paint(line) {
  const re = /(#.*)|(f?"(?:\\.|[^"\\])*"?|f?'(?:\\.|[^'\\])*'?)|\b(\d+(?:\.\d+)?)\b|\b(def|class|return|yield|import|from|with|as|if|elif|else|for|while|break|continue|in|and|or|not|lambda|pass|try|except|finally|True|False|None)\b|\b(print|input|range|str|int|float|len|type|open|list)\b/g;
  const out = []; let last = 0, m;
  while ((m = re.exec(line))) { out.push(line.slice(last, m.index)); out.push(h`<span key=${m.index} className=${m[1] ? 'c' : m[2] ? 's' : m[3] ? 'n' : m[4] ? 'k' : 'f'}>${m[0]}</span>`); last = re.lastIndex }
  out.push(line.slice(last)); return out;
}
const Bar = ({ value }) => h`<div className="bar" role="progressbar" aria-valuenow=${value} aria-valuemin="0" aria-valuemax="100"><i style=${{ width: value + '%' }}></i></div>`;
const Modal = ({ title, onClose, children }) => h`<div className="veil" onClick=${e => e.target === e.currentTarget && onClose()} onKeyDown=${e => e.key === 'Escape' && onClose()}>
  <div className="modal" role="dialog" aria-modal="true" aria-label=${title}><div className="row"><h2>${title}</h2><button onClick=${onClose}>Close</button></div>${children}</div></div>`;

function Editor({ code, onChange, onRun, mark, placeholder }) {
  const lines = code.split('\n');
  const insert = (t, text) => { const s = t.selectionStart; onChange(t.value.slice(0, s) + text + t.value.slice(t.selectionEnd)); requestAnimationFrame(() => t.setSelectionRange(s + text.length, s + text.length)) };
  const key = e => {
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') { e.preventDefault(); onRun() }
    else if (e.key === 'Tab' && !e.shiftKey) { e.preventDefault(); insert(e.target, '    ') }
    else if (e.key === 'Enter') { const before = code.slice(0, e.target.selectionStart).split('\n').pop(); const pad = before.match(/^ */)[0] + (before.trimEnd().endsWith(':') ? '    ' : ''); if (pad) { e.preventDefault(); insert(e.target, '\n' + pad) } }
  };
  return h`<div className="editor"><div className="nums">${lines.map((l, i) => i + 1).join('\n')}</div><div className="code">
    <pre aria-hidden="true">${lines.map((l, i) => h`<span key=${i} className=${mark === i + 1 ? 'ln hl' : 'ln'}>${paint(l)}</span>`)}</pre>
    <textarea id="src" aria-label="Python code editor" value=${code} placeholder=${placeholder} wrap="off" spellCheck="false" autoCapitalize="off" autoCorrect="off" autoComplete="off" onChange=${e => onChange(e.target.value)} onKeyDown=${key}></textarea>
  </div></div>`;
}

/* ---------- account centre ---------- */
function Account({ user, data, onClose, onUser, onImport, install }) {
  const [name, setName] = useState(''), [pass, setPass] = useState(''), [msg, setMsg] = useState(''), [busy, setBusy] = useState(false), [backup, setBackup] = useState('');
  const sign = async create => {
    const db = loadDB(), n = name.trim().toLowerCase();
    if (!/^[a-z0-9_]{3,20}$/.test(n)) return setMsg('Username: 3 to 20 letters, numbers or _.');
    if (pass.length < 6) return setMsg('Password needs at least 6 characters.');
    if (!window.crypto || !crypto.subtle) return setMsg('Accounts need an https address.');
    const has = Object.prototype.hasOwnProperty.call(db.users, n);
    if (create && has) return setMsg('That username already exists on this device.');
    if (!create && !has) return setMsg('No account with that name on this device.');
    setBusy(true);
    if (create) {
      const salt = hex(crypto.getRandomValues(new Uint8Array(16)));
      db.users[n] = { salt, hash: await hashPass(pass, salt), data: db.current ? fresh() : (db.guest || data) };
      db.guest = null;
    } else if (await hashPass(pass, db.users[n].salt) !== db.users[n].hash) { setBusy(false); return setMsg('Wrong password.') }
    setBusy(false); setPass(''); setMsg(''); onUser(n);
  };
  const restore = () => { try { const d = JSON.parse(backup); if (!d.topics || !d.challenges || !Array.isArray(d.days) || !Array.isArray(d.files) || !d.files.length || d.files.some(f => typeof f.name !== 'string' || typeof f.code !== 'string')) throw 0; onImport({ ...fresh(), ...d, active: 0 }); setMsg('Progress restored.') } catch (e) { setMsg('That backup text is not valid.') } };
  const pct = percent(data), streak = streakOf(data.days);
  return h`<${Modal} title="Account centre" onClose=${onClose}>
    <p>${user ? h`Signed in as <b>${user}</b>` : 'You are using a guest profile.'}</p>
    <div className="stats">
      <div><span className=${'flame' + (streak ? ' lit' : '')}>🔥</span><b>${streak}</b>day streak</div>
      <div><span>🏆</span><b>${bestOf(data.days)}</b>best streak</div>
      <div><span>⭐</span><b>${xpOf(data)}</b>XP</div>
    </div>
    <h3>Last 14 days</h3>
    <div className="week">${Array.from({ length: 14 }, (_, i) => daysAgo(13 - i)).map(k => h`<span key=${k} title=${k} className=${data.days.includes(k) ? 'hit' : ''}>${+k.slice(8)}</span>`)}</div>
    <h3>Course learned: ${pct}%</h3><${Bar} value=${pct}/>
    ${CHAPTERS.map((c, i) => h`<div key=${i} className="chrow"><span>${c.title}</span><span>${doneIn(data, i)}/${c.topics.length + 1}</span></div>`)}
    ${user ? h`<button onClick=${() => onUser(null)}>Sign out</button>` : h`<form className="stack" onSubmit=${e => { e.preventDefault(); sign(false) }}>
      <h3>Sign in or create an account</h3>
      <input id="user" placeholder="Username" autoComplete="username" value=${name} onChange=${e => setName(e.target.value)}/>
      <input id="pass" type="password" placeholder="Password (6 or more)" autoComplete="current-password" value=${pass} onChange=${e => setPass(e.target.value)}/>
      <div className="row"><button className="run" disabled=${busy}>Sign in</button><button type="button" disabled=${busy} onClick=${() => sign(true)}>Create account</button></div>
      <p className="dim">Accounts are stored on this device only. Use a password you do not use elsewhere.</p>
    </form>`}
    <p role="status" className="amber">${msg}</p>
    <h3>Move progress to another device</h3>
    <textarea id="backup" className="backup" placeholder="Paste a backup here to restore" value=${backup} onChange=${e => setBackup(e.target.value)}></textarea>
    <div className="row"><button onClick=${() => { const t = JSON.stringify(data); setBackup(t); navigator.clipboard && navigator.clipboard.writeText(t).then(() => setMsg('Backup copied.'), () => setMsg('Select the text and copy it.')) }}>Copy my backup</button><button disabled=${!backup.trim()} onClick=${restore}>Restore from text</button></div>
    <h3>Install the app</h3>
    ${install ? h`<button className="run" onClick=${install}>Install codeX2</button>` : h`<p className="dim">On Android or a computer, open the hosted site in Chrome or Edge and choose Install app in the browser menu. On iPhone or iPad, open it in Safari, tap Share, then Add to Home Screen.</p>`}
  <//>`;
}

/* ---------- app ---------- */
const profile = () => { const db = loadDB(); if (db.current && db.users[db.current]) return db.users[db.current].data; db.current = null; return db.guest = db.guest || fresh() };
const shuffle = n => Array.from({ length: n }, (_, i) => i).sort((a, b) => ((a * 7 + 3) % n) - ((b * 7 + 3) % n) || b - a);

function App() {
  const [user, setUser] = useState(() => { profile(); return loadDB().current });
  const [data, setData] = useState(profile);
  const [ready, setReady] = useState(readyState), [view, setView] = useState('learn'), [topic, setTopic] = useState(0);
  const [mode, setMode] = useState('code'), [order, setOrder] = useState(() => shuffle(CHAPTERS[profile().chapter].challenge.lines.length));
  const [res, setRes] = useState(null), [job, setJob] = useState(null), [busy, setBusy] = useState(false), [answer, setAnswer] = useState('');
  const [plain, setPlain] = useState(true), [viz, setViz] = useState(false), [at, setAt] = useState(0);
  const [modal, setModal] = useState(null), [tabName, setTabName] = useState(''), [tabErr, setTabErr] = useState('');
  const [chat, setChat] = useState([{ duck: true, text: 'Quack! I ask questions and you find the answers.' }]), [toast, setToast] = useState(''), [installEvt, setInstall] = useState(null);
  const drag = useRef(null), hints = useRef(0), log = useRef(null), runToken = useRef(0);
  useEffect(() => { onState = setReady; setReady(readyState); const f = e => { e.preventDefault(); setInstall(e) }; addEventListener('beforeinstallprompt', f); return () => removeEventListener('beforeinstallprompt', f) }, []);
  useEffect(() => { const db = loadDB(); if (user) db.users[user].data = data; else db.guest = data; saveDB() }, [data]);
  useEffect(() => { if (log.current) log.current.scrollTop = log.current.scrollHeight }, [chat]);
  useEffect(() => { if (!toast) return; const t = setTimeout(() => setToast(''), 2600); return () => clearTimeout(t) }, [toast]);

  const ci = data.chapter, ch = CHAPTERS[ci], task = ch.challenge, tp = ch.topics[topic] || ch.topics[0];
  const file = data.files[data.active] || data.files[0];
  const clear = () => { runToken.current++; setRes(null); setJob(null); setAt(0); setBusy(false) };
  const patch = p => setData(d => ({ ...d, ...p }));
  const setCode = code => { setData(d => ({ ...d, files: d.files.map((f, i) => i === d.active ? { ...f, code } : f) })); clear() };
  const openChapter = i => { patch({ chapter: i }); setTopic(0); setOrder(shuffle(CHAPTERS[i].challenge.lines.length)); clear(); setModal(null); setView('learn') };
  const source = () => mode === 'code' ? file.code : order.map(i => task.lines[i]).join('\n');

  async function execute(j) {
    const token = ++runToken.current;
    setBusy(true); setRes(null);
    const r = await runPy(j);
    if (token !== runToken.current) return;
    setBusy(false); setRes(r); setJob(j); setAt(0); setAnswer('');
    if (r.need !== null || r.error || !j.source.trim()) return;
    const passed = j.mode !== 'free' && r.checks.length && r.checks.every(Boolean);
    const today = daysAgo(0), newDay = !data.days.includes(today);
    setData(d => ({ ...d, days: d.days.includes(today) ? d.days : [...d.days, today], challenges: passed ? { ...d.challenges, [j.chapter]: 1 } : d.challenges }));
    if (newDay) setToast(`🔥 Streak: ${streakOf([...data.days, today])} day${streakOf([...data.days, today]) > 1 ? 's' : ''}!`);
    else if (passed && !data.challenges[j.chapter]) setToast('⭐ Challenge complete! +30 XP');
  }
  const run = () => {
    if (busy) return;
    setView('out');
    const src = source(), main = mode === 'code' ? file.name : 'blocks.py';
    execute({ files: data.files, main, source: src, inputs: [], seed: Date.now() % 100000, checks: task.steps.map(s => s[1]), chapter: ci, mode: 'challenge' });
  };
  const sendInput = e => { e.preventDefault(); execute({ ...job, inputs: [...job.inputs, answer] }) };

  const addTab = (name, code) => { const i = data.files.findIndex(f => f.name === name); if (i >= 0) patch({ files: data.files.map((f, k) => k === i ? { name, code } : f), active: i }); else patch({ files: [...data.files, { name, code }], active: data.files.length }); setMode('code'); clear() };
  const createTab = e => {
    e.preventDefault();
    let n = tabName.trim(); if (n && !n.endsWith('.py')) n += '.py';
    if (!/^[A-Za-z_][A-Za-z0-9_]{0,30}\.py$/.test(n)) return setTabErr('Start with a letter and use letters, numbers or _ only.');
    if (data.files.some(f => f.name === n)) return setTabErr('A tab with that name already exists.');
    addTab(n, ''); setModal(null); setTabName('');
  };
  const removeTab = i => { const files = data.files.filter((f, k) => k !== i); patch({ files, active: Math.min(data.active > i ? data.active - 1 : data.active, files.length - 1) }); clear(); setModal(null) };
  const tryExample = () => { const n = `ch${ci + 1}_example${topic + 1}.py`; const old = data.files.find(f => f.name === n); if (old) { patch({ active: data.files.indexOf(old) }); setMode('code'); clear() } else addTab(n, tp[2]); setView('code') };
  const learned = !!data.topics[ci + '.' + topic];
  const markTopic = () => { if (!learned) { setData(d => ({ ...d, topics: { ...d.topics, [ci + '.' + topic]: 1 } })); setToast('⭐ Topic learned! +10 XP') } if (topic < ch.topics.length - 1) setTopic(topic + 1) };

  const passedNow = res && job && job.chapter === ci ? res.checks : [];
  const stepDone = i => !!data.challenges[ci] || !!passedNow[i];
  const say = (q, a) => setChat(c => [...c, { text: q }, { duck: true, text: a }]);
  const nudge = () => { const i = task.steps.findIndex((s, k) => !stepDone(k)); say('Give me a nudge', i < 0 ? 'You passed this challenge. Can you explain each line aloud?' : task.steps[i][2]) };
  const why = () => say('Explain this error', res && res.error ? explain(res.error) + ' What did you expect that line to do?' : res ? 'I see no error. Which step is still unticked, and what differs?' : 'Press Run & Check first.');

  const frames = res ? res.trace : [], frame = viz && frames.length ? frames[Math.min(at, frames.length - 1)] : null;
  const shown = res ? (frame ? res.out.slice(0, frame.out) : res.out) : '';
  const move = (a, b) => { if (a === null || b < 0 || b >= order.length) return; const o = [...order]; o.splice(b, 0, o.splice(a, 1)[0]); setOrder(o); clear() };
  const pct = percent(data), streak = streakOf(data.days), today = data.days.includes(daysAgo(0));
  const placeholder = `# Write your own Python here\n# Challenge: ${task.name}\n${task.steps.map((s, i) => `# TODO ${i + 1}: ${s[0].replace(/`/g, '')}`).join('\n')}\n\n# Example:\n# name = input("Your name? ")\n# print("Hi", name)`;

  return h`<${React.Fragment}>
  <nav>
    <div className="logo"><b>></b> codeX2</div>
    <button onClick=${() => setModal('chapters')}>📚 Chapters</button>
    <span className="pill lock">🔒 Python • ${pct}%</span>
    <button className=${'streak' + (today ? ' lit' : '')} onClick=${() => setModal('account')}><span key=${streak} className="flame">🔥</span> ${streak}</button>
    <button onClick=${() => setModal('sheet')} aria-label="Syntax cheat sheet">📄 <span className="wide">Cheat Sheet</span></button>
    <button onClick=${() => setModal('account')}>👤 <span className="wide">${user || 'Account'}</span></button>
  </nav>
  <main data-view=${view}>
    <section className="pane learn">
      <h3>Chapter ${ci + 1} of ${CHAPTERS.length}</h3><h2>${ch.title}</h2>
      <div className="chips">${ch.topics.map((t, i) => h`<button key=${i} className=${i === topic ? 'on' : ''} onClick=${() => setTopic(i)}>${data.topics[ci + '.' + i] ? '✓ ' : ''}${t[0]}</button>`)}</div>
      <p>${tp[1]}</p>
      <pre className="example">${tp[2].split('\n').map((l, i) => h`<span key=${i} className="ln">${paint(l)}</span>`)}</pre>
      <div className="row"><button onClick=${tryExample}>Try this example</button><button className="run" onClick=${markTopic}>${learned ? 'Learned ✓' : 'Mark as learned'}</button></div>
      <h3 className="rule">Challenge: ${task.name}</h3>
      ${task.steps.map((s, i) => h`<div key=${i} className=${'step' + (stepDone(i) ? ' done' : '')}><span className="tick">${stepDone(i) ? '✓' : i + 1}</span><div>${inline(s[0])}</div></div>`)}
      <div className="row">
        <button className=${mode === 'code' ? 'on' : ''} onClick=${() => { setMode('code'); clear(); setView('code') }}>Code Mode</button>
        <button className=${mode === 'blocks' ? 'on' : ''} onClick=${() => { setMode('blocks'); clear(); setView('code') }}>Logic Blocks Mode</button>
      </div>
      ${data.challenges[ci] && ci < CHAPTERS.length - 1 && h`<button className="run" onClick=${() => openChapter(ci + 1)}>Next chapter →</button>`}
    </section>
    <section className="pane work">
      ${mode === 'code' ? h`<div className="tabs" role="tablist">
        ${data.files.map((f, i) => h`<div key=${f.name} className=${'tab' + (i === data.active ? ' active' : '')}><button role="tab" aria-selected=${i === data.active} onClick=${() => { patch({ active: i }); clear() }}>${f.name}</button>${data.files.length > 1 && h`<button aria-label=${'Close ' + f.name} onClick=${() => setModal({ close: i })}>×</button>`}</div>`)}
        <button aria-label="New tab" onClick=${() => { setTabName(''); setTabErr(''); setModal('tab') }}>+ New</button>
      </div>` : h`<h3>Put the lines of "${task.name}" in order</h3>`}
      <div className="row">
        <button onClick=${() => { if (mode === 'code') setModal('reset'); else { setOrder(shuffle(task.lines.length)); clear() } }}>Reset Code</button>
        <button className=${viz ? 'on' : ''} onClick=${() => { setViz(!viz); setAt(0) }}>Visualizer</button>
        <button className="run grow" disabled=${busy} onClick=${run}>${busy ? (ready === 'ready' ? 'Running…' : 'Loading Python…') : '▶ Run & Check'}</button>
      </div>
      ${mode === 'code' ? h`<${Editor} code=${file.code} onChange=${setCode} onRun=${run} mark=${frame && frame.line} placeholder=${placeholder}/>`
      : h`<div className="blocks">${order.map((n, i) => h`<div key=${n} className=${'block' + (frame && frame.line === i + 1 ? ' hl' : '')} draggable="true" onDragStart=${e => { drag.current = i; e.dataTransfer.setData('text', String(i)) }} onDragOver=${e => e.preventDefault()} onDrop=${e => { e.preventDefault(); move(drag.current, i); drag.current = null }}>
          <span>${paint(task.lines[n])}</span><button aria-label="Move up" onClick=${() => move(i, i - 1)}>↑</button><button aria-label="Move down" onClick=${() => move(i, i + 1)}>↓</button></div>`)}</div>`}
      ${viz && (frame ? h`<div className="viz"><div className="row"><button disabled=${at === 0} onClick=${() => setAt(at - 1)}>← Back</button><button disabled=${at >= frames.length - 1} onClick=${() => setAt(at + 1)}>Next →</button><span>Step ${at + 1}/${frames.length}, line ${frame.line}</span></div><div className="row">${Object.entries(frame.vars).map(([k, v]) => h`<code key=${k}>${k} = ${v}</code>`)}</div></div>` : h`<p className="dim">Run your code, then step through it line by line.</p>`)}
    </section>
    <section className="pane side">
      <h3>Console</h3>
      <label className="row"><input type="checkbox" id="plain" checked=${plain} onChange=${e => setPlain(e.target.checked)}/> Human-translated errors</label>
      <div className="out" aria-live="polite">${busy ? 'Running…' : !res ? (ready === 'failed' ? 'Python could not load. Check your connection and reload.' : 'Press Run & Check to see your output.') : shown || (res.error ? '' : 'Ran with no errors. Nothing printed.')}${res && res.error && !plain ? `\nLine ${res.error.line || '?'}: ${res.error.type}: ${res.error.msg}` : ''}</div>
      ${res && res.need !== null && h`<form className="row" onSubmit=${sendInput}><input id="stdin" autoFocus aria-label="Program input" placeholder="Type your answer, then Enter" value=${answer} onChange=${e => setAnswer(e.target.value)}/><button className="run">Enter</button></form>`}
      ${res && res.error && plain && h`<div className="warn"><b>Oops!</b> ${inline(explain(res.error))}</div>`}
      <h3 className="rule">🦆 Rubber Duck mentor</h3>
      <div className="chat" ref=${log}>${chat.map((m, i) => h`<div key=${i} className=${'msg' + (m.duck ? '' : ' me')}>${inline(m.text)}</div>`)}</div>
      <div className="row"><button onClick=${nudge}>Give me a nudge</button><button onClick=${why}>Explain this error</button></div>
    </section>
  </main>
  <div className="bottom">${[['learn', '📘 Learn'], ['code', '⌨️ Code'], ['out', '🖥 Output']].map(([v, l]) => h`<button key=${v} className=${view === v ? 'on' : ''} onClick=${() => setView(v)}>${l}</button>`)}</div>
  ${toast && h`<div className="toast" role="status">${toast}</div>`}
  ${modal === 'account' && h`<${Account} user=${user} data=${data} onClose=${() => setModal(null)} install=${installEvt && (() => { installEvt.prompt(); setInstall(null) })}
    onImport=${d => { setData(d); setOrder(shuffle(CHAPTERS[d.chapter].challenge.lines.length)); setTopic(0); clear() }}
    onUser=${n => { const db = loadDB(); db.current = n; const d = profile(); saveDB(); setUser(n); setData(d); setTopic(0); setOrder(shuffle(CHAPTERS[d.chapter].challenge.lines.length)); clear() }}/>`}
  ${modal === 'chapters' && h`<${Modal} title="Chapters" onClose=${() => setModal(null)}>${CHAPTERS.map((c, i) => h`<button key=${i} className=${'chapter' + (i === ci ? ' current' : '')} onClick=${() => openChapter(i)}>
      <span className="num">${String(i + 1).padStart(2, '0')}</span><span><b>${c.title}</b><small>${c.sub}</small><${Bar} value=${Math.round(doneIn(data, i) / (c.topics.length + 1) * 100)}/></span></button>`)}<//>`}
  ${modal === 'tab' && h`<${Modal} title="Name your new tab" onClose=${() => setModal(null)}><form className="stack" onSubmit=${createTab}><input id="tabname" autoFocus placeholder="my_program.py" value=${tabName} onChange=${e => { setTabName(e.target.value); setTabErr('') }}/><p className="amber">${tabErr}</p><button className="run">Create tab</button></form><//>`}
  ${modal && modal.close !== undefined && h`<${Modal} title="Close tab?" onClose=${() => setModal(null)}><p>${data.files[modal.close].name} and its code will be deleted.</p><button onClick=${() => removeTab(modal.close)}>Delete tab</button><//>`}
  ${modal === 'reset' && h`<${Modal} title="Reset code?" onClose=${() => setModal(null)}><p>This clears ${file.name}.</p><button onClick=${() => { setCode(''); setModal(null) }}>Clear the code</button><//>`}
  ${modal === 'sheet' && h`<${Modal} title="Syntax cheat sheet" onClose=${() => setModal(null)}>${CHAPTERS.map(c => h`<details key=${c.title}><summary>${c.title}</summary>${c.topics.map(t => h`<div key=${t[0]}><h3>${t[0]}</h3><pre className="example">${t[2]}</pre></div>`)}</details>`)}<//>`}
  <//>`;
}
startWorker();
ReactDOM.createRoot(document.getElementById('root')).render(h`<${App}/>`);
if ('serviceWorker' in navigator && document.querySelector('link[rel=manifest]')) navigator.serviceWorker.register('sw.js').catch(() => {});
