(function (root) {
  'use strict';

  const VERSION = 1;
  const MAX_SCORES = 5;
  const SCORE_KEY = 'techno_monster_scores';
  const PENDING_KEY = 'technomonster.score.pending.v1';
  const LAST_KEY = 'technomonster.score.lastSaved.v1';
  const DB_NAME = 'technomonster-score-storage';
  const DB_STORE = 'handles';
  const DB_KEY = 'game-directory:' + root.location.pathname;
  const DIRECTORY_LOCK = 'technomonster-score-write:' + DB_KEY;
  const HELPER_BASE = root.TECHNOMONSTER_HOST?.apiBase || '/arcade';
  const HELPER = HELPER_BASE + '/scores';
  let scores = [];
  let pending = [];
  let legacyScores = [];
  let method = 'Detectando armazenamento';
  let available = false;
  let fileExists = false;
  let lastSaved = null;
  let lastError = '';
  let pendingReadable = true;
  let legacyReadable = true;
  let recovered = false;
  let directoryHandle = null;
  let helperToken = null;
  let ready = false;
  let initialization;
  let flushJob = null;
  let refreshJob = null;

  function cleanEntry(value, requireRunId) {
    if (!value || typeof value !== 'object' || Array.isArray(value) ||
        typeof value.name !== 'string' || !value.name.trim() || value.name.length > 64 ||
        !Number.isSafeInteger(value.score) || value.score < 0 ||
        (requireRunId && (typeof value.runId !== 'string' || !value.runId || value.runId.length > 128)) ||
        (value.runId !== undefined && (typeof value.runId !== 'string' || !value.runId || value.runId.length > 128))) {
      throw new Error('Registro de pontuação inválido.');
    }
    const entry = { name: value.name, score: value.score };
    if (value.runId !== undefined) entry.runId = value.runId;
    return entry;
  }

  function cleanDocument(value) {
    if (!value || typeof value !== 'object' || Array.isArray(value) || value.version !== VERSION ||
        !Array.isArray(value.scores) || value.scores.length > MAX_SCORES) {
      throw new Error('Formato do arquivo de pontuações inválido.');
    }
    const entries = value.scores.map(entry => cleanEntry(entry, false));
    const ids = entries.filter(entry => entry.runId).map(entry => entry.runId);
    if (new Set(ids).size !== ids.length) throw new Error('O arquivo contém IDs de corrida duplicados.');
    const processedRuns = value.processedRuns === undefined ? [] : value.processedRuns;
    if (!Array.isArray(processedRuns) || processedRuns.some(id => typeof id !== 'string' || !id || id.length > 128) ||
        new Set(processedRuns).size !== processedRuns.length) {
      throw new Error('Lista de corridas processadas inválida.');
    }
    entries.sort((a, b) => b.score - a.score);
    return { version: VERSION, scores: entries, processedRuns };
  }

  function sortedUnique(entries) {
    const result = [];
    for (const raw of entries) {
      const entry = cleanEntry(raw, false);
      if (entry.runId && result.some(item => item.runId === entry.runId)) continue;
      result.push(entry);
    }
    return result.sort((a, b) => b.score - a.score).slice(0, MAX_SCORES);
  }

  function readLocal(key) {
    try { return root.localStorage.getItem(key); }
    catch (error) { lastError = 'Armazenamento do navegador indisponível: ' + error.message; return null; }
  }

  function writeLocal(key, value) {
    try {
      root.localStorage.setItem(key, value);
      if (root.localStorage.getItem(key) !== value) throw new Error('O navegador não confirmou a gravação.');
      return true;
    } catch (error) {
      lastError = 'Contingência do navegador indisponível: ' + error.message;
      return false;
    }
  }

  function readLegacyScores() {
    const raw = readLocal(SCORE_KEY);
    if (!raw) return [];
    try {
      const value = JSON.parse(raw);
      if (!Array.isArray(value)) throw new Error('A lista antiga de pontuações não é válida.');
      return value.map((entry, index) => {
        const clean = cleanEntry(entry, false);
        return clean.runId ? clean : { ...clean, runId: legacyRunId(clean, index) };
      });
    } catch (error) {
      legacyReadable = false;
      lastError = 'Não foi possível ler a lista anterior do navegador: ' + error.message;
      return [];
    }
  }

  function readPending() {
    const raw = readLocal(PENDING_KEY);
    if (!raw) return [];
    try {
      const value = JSON.parse(raw);
      if (!Array.isArray(value)) throw new Error('A fila pendente não é uma lista.');
      return value.map(entry => cleanEntry(entry, true));
    } catch (error) {
      pendingReadable = false;
      lastError = 'Fila pendente inválida; conteúdo preservado: ' + error.message;
      return [];
    }
  }

  function makeRunId() {
    if (root.crypto && typeof root.crypto.randomUUID === 'function') return root.crypto.randomUUID();
    return Date.now().toString(36) + '-' + Math.random().toString(36).slice(2) + '-' + Math.random().toString(36).slice(2);
  }

  function legacyRunId(entry, index) {
    let hash = 2166136261;
    const source = entry.name + '\u0000' + entry.score + '\u0000' + index;
    for (let i = 0; i < source.length; i++) hash = Math.imul(hash ^ source.charCodeAt(i), 16777619);
    return 'legacy-' + index.toString(36) + '-' + (hash >>> 0).toString(16);
  }

  function queueLegacyMigration(permanent) {
    legacyScores.forEach(entry => {
      const alreadyStored = (permanent || []).some(item =>
        item.runId === entry.runId || (!item.runId && item.name === entry.name && item.score === entry.score));
      const alreadyPending = pending.some(item => item.runId === entry.runId);
      if (!alreadyStored && !alreadyPending) pending.push(entry);
    });
  }

  function combinedScores(permanent) {
    const stored = permanent || [];
    const unmigratedLegacy = legacyScores.filter(entry => !stored.some(item =>
      item.runId === entry.runId || (!item.runId && item.name === entry.name && item.score === entry.score)));
    return sortedUnique([...stored, ...unmigratedLegacy, ...pending]);
  }

  function snapshot() {
    if (legacyReadable) writeLocal(SCORE_KEY, JSON.stringify(scores));
    if (pendingReadable) writeLocal(PENDING_KEY, JSON.stringify(pending));
  }

  function clearTransientError() {
    if (/^(Gravação permanente não confirmada|Auxiliar local indisponível|Arquivo permanente indisponível):/.test(lastError)) {
      lastError = '';
    }
  }

  function mergeScores(permanent) {
    scores = combinedScores(permanent);
    snapshot();
  }

  function openDatabase() {
    return new Promise((resolve, reject) => {
      if (!root.indexedDB) { reject(new Error('IndexedDB indisponível neste navegador.')); return; }
      const request = root.indexedDB.open(DB_NAME, 1);
      request.onupgradeneeded = () => request.result.createObjectStore(DB_STORE);
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error || new Error('Não foi possível abrir IndexedDB.'));
    });
  }

  async function idbGet() {
    const db = await openDatabase();
    return new Promise((resolve, reject) => {
      const request = db.transaction(DB_STORE, 'readonly').objectStore(DB_STORE).get(DB_KEY);
      request.onsuccess = () => { db.close(); resolve(request.result || null); };
      request.onerror = () => { db.close(); reject(request.error || new Error('Não foi possível ler IndexedDB.')); };
    });
  }

  async function idbPut(handle) {
    const db = await openDatabase();
    return new Promise((resolve, reject) => {
      const transaction = db.transaction(DB_STORE, 'readwrite');
      transaction.objectStore(DB_STORE).put(handle, DB_KEY);
      transaction.oncomplete = () => { db.close(); resolve(); };
      transaction.onerror = () => { db.close(); reject(transaction.error || new Error('Não foi possível persistir a autorização.')); };
      transaction.onabort = () => { db.close(); reject(transaction.error || new Error('A autorização não foi persistida.')); };
    });
  }

  async function readHandleFile(directory, name) {
    try {
      const handle = await directory.getFileHandle(name);
      return { handle, text: await (await handle.getFile()).text() };
    } catch (error) {
      if (error.name === 'NotFoundError') return null;
      throw error;
    }
  }

  async function writeHandleFile(handle, text) {
    let stream;
    try {
      stream = await handle.createWritable();
      await stream.write(text);
      await stream.close();
    } catch (error) {
      try { await stream?.abort(); } catch {}
      throw error;
    }
  }

  async function readDirectoryDocument(directory) {
    const dataDirectory = await directory.getDirectoryHandle('data', { create: true });
    const [main, backup] = await Promise.all([
      readHandleFile(dataDirectory, 'scores.json'),
      readHandleFile(dataDirectory, 'scores.json.bak')
    ]);
    let mainDocument = null, backupDocument = null, mainError = null;
    try { if (main) mainDocument = cleanDocument(JSON.parse(main.text)); } catch (error) { mainError = error; }
    try { if (backup) backupDocument = cleanDocument(JSON.parse(backup.text)); } catch {}
    if (mainDocument) return { directory: dataDirectory, document: mainDocument, recovered: false, main };
    if (backupDocument) {
      const target = main ? main.handle : await dataDirectory.getFileHandle('scores.json', { create: true });
      await writeHandleFile(target, JSON.stringify(backupDocument, null, 2) + '\n');
      const restored = cleanDocument(JSON.parse(await (await target.getFile()).text()));
      if (JSON.stringify(restored) !== JSON.stringify(backupDocument)) throw new Error('A recuperação do backup não foi confirmada.');
      return { directory: dataDirectory, document: restored, recovered: true, main: { handle: target } };
    }
    if (main || backup) throw new Error('Arquivo de pontuações inválido e sem backup válido; arquivos preservados. ' + (mainError ? mainError.message : ''));
    const empty = { version: VERSION, scores: [], processedRuns: [] };
    const target = await dataDirectory.getFileHandle('scores.json', { create: true });
    await writeHandleFile(target, JSON.stringify(empty, null, 2) + '\n');
    const initialized = cleanDocument(JSON.parse(await (await target.getFile()).text()));
    if (JSON.stringify(initialized) !== JSON.stringify(empty)) throw new Error('A criação do arquivo de pontuações não foi confirmada.');
    return { directory: dataDirectory, document: initialized, recovered: false, main: { handle: target } };
  }

  async function writeDirectoryRun(entry) {
    if (!root.navigator.locks || typeof root.navigator.locks.request !== 'function') {
      throw new Error('Bloqueio entre janelas indisponível; use o auxiliar Python para gravar com segurança.');
    }
    return root.navigator.locks.request(DIRECTORY_LOCK, async () => {
      const loaded = await readDirectoryDocument(directoryHandle);
      const current = loaded.document;
      if (current.processedRuns.includes(entry.runId)) return current;
      const updated = cleanDocument({
        version: VERSION,
        scores: [...current.scores, entry].sort((a, b) => b.score - a.score).slice(0, MAX_SCORES),
        processedRuns: [...current.processedRuns, entry.runId]
      });
      const backup = await loaded.directory.getFileHandle('scores.json.bak', { create: true });
      await writeHandleFile(backup, JSON.stringify(current, null, 2) + '\n');
      const verifiedBackup = cleanDocument(JSON.parse(await (await backup.getFile()).text()));
      if (JSON.stringify(verifiedBackup) !== JSON.stringify(current)) throw new Error('A cópia de segurança não foi confirmada; arquivo principal preservado.');
      await writeHandleFile(loaded.main.handle, JSON.stringify(updated, null, 2) + '\n');
      const verified = cleanDocument(JSON.parse(await (await loaded.main.handle.getFile()).text()));
      if (JSON.stringify(verified) !== JSON.stringify(updated)) {
        await writeHandleFile(loaded.main.handle, JSON.stringify(current, null, 2) + '\n');
        throw new Error('A verificação da gravação falhou; os dados anteriores foram restaurados.');
      }
      return verified;
    });
  }

  async function helperRequest(path, options) {
    const response = await fetch(path, options);
    if (!response.ok) {
      let detail = '';
      try { detail = (await response.json()).error || ''; } catch {}
      throw new Error(detail || 'Auxiliar local respondeu HTTP ' + response.status + '.');
    }
    return response.json();
  }

  async function discoverHelper() {
    if (!/^https?:$/.test(root.location.protocol) || !['127.0.0.1', 'localhost'].includes(root.location.hostname)) return false;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 1200);
    try {
      const health = await helperRequest(HELPER_BASE + '/health', { cache: 'no-store', signal: controller.signal });
      if (health.service !== 'technomonster-local') return false;
      const capability = await helperRequest(HELPER_BASE + '/local-capability', { cache: 'no-store', signal: controller.signal });
      if (typeof capability.token !== 'string' || !capability.token) throw new Error('Auxiliar local sem token válido.');
      helperToken = capability.token;
      method = root.TECHNOMONSTER_HOST ? 'WePlay · arquivo permanente' : 'Auxiliar Python (localhost)';
      return true;
    } catch {
      return false;
    } finally { clearTimeout(timer); }
  }

  async function readHelperScores() {
    const document = await helperRequest(HELPER, {
      cache: 'no-store',
      headers: { 'X-Arcade-Token': helperToken }
    });
    const clean = cleanDocument(document);
    recovered = recovered || document.recovered === true;
    return clean.scores;
  }

  async function writeHelperRun(entry) {
    const document = await helperRequest(HELPER, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Arcade-Token': helperToken },
      body: JSON.stringify(entry)
    });
    const clean = cleanDocument(document);
    recovered = recovered || document.recovered === true;
    return clean.scores;
  }

  async function discoverDirectory() {
    if (directoryHandle) return true;
    try { directoryHandle = await idbGet(); }
    catch (error) { lastError = 'Não foi possível recuperar a autorização de pasta: ' + error.message; }
    if (!directoryHandle) {
      method = root.showDirectoryPicker ? 'Arquivo na pasta (aguardando autorização F8)' : 'Arquivo nativo indisponível';
      return false;
    }
    try {
      const permission = await directoryHandle.queryPermission({ mode: 'readwrite' });
      if (permission !== 'granted') {
        method = 'Arquivo na pasta (autorização necessária em F8)';
        available = false;
        return false;
      }
      const loaded = await readDirectoryDocument(directoryHandle);
      fileExists = true;
      recovered = recovered || loaded.recovered;
      available = true;
      method = 'Arquivo JSON autorizado';
      clearTransientError();
      return loaded.document.scores;
    } catch (error) {
      available = false;
      lastError = 'Arquivo permanente indisponível: ' + error.message;
      method = 'Arquivo JSON (erro de leitura/gravação)';
      return false;
    }
  }

  async function flush() {
    if (flushJob) return flushJob;
    flushJob = (async () => {
      if (!available || pending.length === 0) return pending.length === 0;
      while (pending.length) {
        const entry = pending[0];
        try {
          let permanent;
          if (helperToken) permanent = await writeHelperRun(entry);
          else permanent = await writeDirectoryRun(entry);
          pending.shift();
          scores = combinedScores(permanent);
          lastSaved = new Date().toISOString();
          clearTransientError();
          writeLocal(LAST_KEY, lastSaved);
          snapshot();
        } catch (error) {
          lastError = 'Gravação permanente não confirmada: ' + error.message;
          snapshot();
          return false;
        }
      }
      return true;
    })().finally(() => { flushJob = null; });
    return flushJob;
  }

  async function initialize() {
    const savedTime = readLocal(LAST_KEY);
    if (savedTime && !Number.isNaN(Date.parse(savedTime))) lastSaved = savedTime;
    legacyScores = readLegacyScores();
    pending = readPending();
    scores = sortedUnique([...legacyScores, ...pending]);
    const hasHelper = await discoverHelper();
    let permanent = [];
    if (hasHelper) {
      try {
        permanent = await readHelperScores();
        available = true;
        fileExists = true;
      } catch (error) {
        available = false;
        lastError = 'Auxiliar local indisponível: ' + error.message;
      }
    } else {
      const directoryScores = await discoverDirectory();
      if (directoryScores !== false) permanent = directoryScores;
    }
    mergeScores(permanent);
    queueLegacyMigration(permanent);
    if (available) await flush();
    else snapshot();
    return scores;
  }

  function init() {
    if (!initialization) initialization = initialize().catch(error => {
      available = false;
      lastError = 'Inicialização do armazenamento falhou: ' + error.message;
      return scores;
    }).finally(() => { ready = true; });
    return initialization;
  }

  async function authorizeDirectory() {
    if (!root.showDirectoryPicker) throw new Error('Este navegador não oferece seleção de pasta. Use o auxiliar Python local.');
    const selected = await root.showDirectoryPicker({ id: 'technomonster-scores', mode: 'readwrite' });
    const index = await selected.getFileHandle('index.html');
    if (!(await (await index.getFile()).text()).includes('TechnoMonster')) throw new Error('Selecione a pasta do TechnoMonster que contém index.html.');
    const arcade = await selected.getDirectoryHandle('arcade');
    await arcade.getFileHandle('input-core.js');
    if (await selected.requestPermission({ mode: 'readwrite' }) !== 'granted') throw new Error('Permissão de gravação não concedida.');
    directoryHandle = selected;
    helperToken = null;
    method = 'Arquivo JSON autorizado';
    try { await idbPut(selected); }
    catch (error) { lastError = 'Pasta autorizada nesta sessão, mas IndexedDB não persistiu a referência: ' + error.message; }
    const loaded = await readDirectoryDocument(selected);
    available = true;
    fileExists = true;
    recovered = recovered || loaded.recovered;
    scores = combinedScores(loaded.document.scores);
    queueLegacyMigration(loaded.document.scores);
    snapshot();
    await flush();
    return status();
  }

  function record(name, score) {
    const entry = cleanEntry({ name, score, runId: makeRunId() }, true);
    pending.push(entry);
    scores = sortedUnique([...scores, entry]);
    snapshot();
    if (available) void flush();
    return entry.runId;
  }

  function getScores(excludeRunId) {
    return scores.filter(entry => entry.runId !== excludeRunId).map(entry => ({ name: entry.name, score: entry.score }));
  }
  function status() {
    return {
      method,
      available,
      ready,
      fileExists,
      count: scores.length,
      lastSaved,
      pending: pending.length,
      recovered,
      error: lastError
    };
  }
  async function refreshStorage() {
    const initializationPending = !ready;
    await init();
    if (initializationPending) return status();
    if (!helperToken) await discoverHelper();
    if (helperToken) {
      try { mergeScores(await readHelperScores()); available = true; fileExists = true; clearTransientError(); }
      catch (error) {
        helperToken = null;
        lastError = 'Auxiliar local indisponível: ' + error.message;
        if (await discoverHelper()) {
          try { mergeScores(await readHelperScores()); available = true; fileExists = true; clearTransientError(); }
          catch (retryError) { available = false; lastError = 'Auxiliar local indisponível: ' + retryError.message; }
        } else available = false;
      }
    } else if (directoryHandle) {
      try {
        const permission = await directoryHandle.queryPermission({ mode: 'readwrite' });
        if (permission === 'granted') {
          const loaded = await readDirectoryDocument(directoryHandle);
          mergeScores(loaded.document.scores);
          available = true;
          fileExists = true;
          recovered = recovered || loaded.recovered;
          clearTransientError();
        } else {
          available = false;
          method = 'Arquivo na pasta (autorização necessária em F8)';
        }
      } catch (error) { available = false; lastError = 'Arquivo permanente indisponível: ' + error.message; }
    }
    await flush();
    return status();
  }

  function refresh() {
    if (refreshJob) return refreshJob;
    refreshJob = refreshStorage().finally(() => { refreshJob = null; });
    return refreshJob;
  }

  root.ScoreStorage = { init, record, getScores, status, refresh, authorizeDirectory };
  void init();
  root.setInterval(() => {
    if (ready && (pending.length || !available)) void refresh();
  }, 5000);
  root.addEventListener('online', () => { if (ready && (pending.length || !available)) void refresh(); });
  root.document.addEventListener('visibilitychange', () => {
    if (ready && !root.document.hidden && (pending.length || !available)) void refresh();
  });
})(window);
