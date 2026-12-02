// Data/auth backend. Two implementations with the same interface:
//  - Firebase (Auth + Firestore) when js/firebase-config.js has a config
//  - Demo (localStorage, single local admin) when it does not
// Interface:
//   mode, init(), onAuth(cb), signIn(email,pw,remember), signOut(), resetPassword(email),
//   createAuthUser(email,pw) -> uid, get(path), watch(col, cb) -> unsub,
//   query(col, field, value), recent(col, orderField, n), commit(ops), nextSeq(key)
// ops: [{op:'set'|'merge'|'delete', path:'col/id', data}]

const FB = 'https://www.gstatic.com/firebasejs/10.14.1/';

export async function createBackend(config) {
  if (config && config.apiKey && config.projectId) return firebaseBackend(config);
  return demoBackend();
}

/* ------------------------------------------------------------------ */
async function firebaseBackend(config) {
  const [appM, authM, fsM] = await Promise.all([
    import(FB + 'firebase-app.js'),
    import(FB + 'firebase-auth.js'),
    import(FB + 'firebase-firestore.js'),
  ]);
  const app = appM.initializeApp(config);
  const auth = authM.getAuth(app);
  const db = fsM.getFirestore(app);
  const { doc, getDoc, collection, onSnapshot, getDocs, query, where, orderBy, limit, writeBatch, runTransaction } = fsM;
  const ref = p => doc(db, ...p.split('/'));
  const snapList = qs => qs.docs.map(d => ({ id: d.id, ...d.data() }));

  return {
    mode: 'firebase',
    onAuth(cb) {
      return authM.onAuthStateChanged(auth, u => cb(u ? { uid: u.uid, email: u.email } : null));
    },
    async signIn(email, pw, remember) {
      await authM.setPersistence(auth, remember ? authM.browserLocalPersistence : authM.browserSessionPersistence);
      await authM.signInWithEmailAndPassword(auth, email, pw);
    },
    signOut() { return authM.signOut(auth); },
    resetPassword(email) { return authM.sendPasswordResetEmail(auth, email); },
    async createAuthUser(email, pw) {
      // A secondary app instance so the admin who creates the account stays signed in.
      const name = 'second-' + Date.now();
      const app2 = appM.initializeApp(config, name);
      const auth2 = authM.getAuth(app2);
      try {
        const cred = await authM.createUserWithEmailAndPassword(auth2, email, pw);
        return cred.user.uid;
      } finally {
        try { await authM.signOut(auth2); } catch (e) { /* ignore */ }
        try { await appM.deleteApp(app2); } catch (e) { /* ignore */ }
      }
    },
    async get(path) {
      const s = await getDoc(ref(path));
      return s.exists() ? { id: s.id, ...s.data() } : null;
    },
    watch(col, cb, onErr) {
      return onSnapshot(collection(db, col), qs => cb(snapList(qs)), e => { console.error(col, e); onErr && onErr(e); });
    },
    async query(col, field, value) {
      return snapList(await getDocs(query(collection(db, col), where(field, '==', value))));
    },
    async recent(col, field, n) {
      return snapList(await getDocs(query(collection(db, col), orderBy(field, 'desc'), limit(n))));
    },
    async commit(ops) {
      // Firestore batches hold at most 500 writes; split large jobs.
      for (let i = 0; i < ops.length; i += 450) {
        const b = writeBatch(db);
        for (const o of ops.slice(i, i + 450)) {
          if (o.op === 'delete') b.delete(ref(o.path));
          else b.set(ref(o.path), clean(o.data), { merge: o.op === 'merge' });
        }
        await b.commit();
      }
    },
    async nextSeq(key) {
      const r = ref('counters/' + key);
      return runTransaction(db, async tx => {
        const s = await tx.get(r);
        const n = (s.exists() ? s.data().n : 0) + 1;
        tx.set(r, { n });
        return n;
      });
    },
  };
}

// Firestore rejects undefined values.
function clean(v) {
  if (Array.isArray(v)) return v.map(clean);
  if (v && typeof v === 'object') {
    const o = {};
    for (const [k, x] of Object.entries(v)) if (x !== undefined) o[k] = clean(x);
    return o;
  }
  return v;
}

/* ------------------------------------------------------------------ */
function demoBackend() {
  const KEY = 'qlts-demo-v1';
  let data;
  try { data = JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { data = {}; }
  const watchers = {};
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(data)); } catch (e) { console.warn(e); } };
  const list = col => Object.entries(data[col] || {}).map(([id, v]) => ({ id, ...structuredClone(v) }));
  const fire = col => (watchers[col] || []).forEach(cb => cb(list(col)));
  const deepMerge = (a, b) => {
    const o = { ...(a || {}) };
    for (const [k, v] of Object.entries(b)) {
      o[k] = v && typeof v === 'object' && !Array.isArray(v) && o[k] && typeof o[k] === 'object' && !Array.isArray(o[k]) ? deepMerge(o[k], v) : v;
    }
    return o;
  };
  if (!data.users) {
    data.users = { demo: { name: 'Quản trị (dùng thử)', email: 'demo@local', role: 'admin', active: true } };
    data.meta = { app: { createdAt: new Date().toISOString() } };
    save();
  }
  return {
    mode: 'demo',
    onAuth(cb) { setTimeout(() => cb({ uid: 'demo', email: 'demo@local' }), 0); return () => {}; },
    async signIn() {}, async signOut() { location.reload(); },
    resetDemo() { localStorage.removeItem(KEY); location.reload(); },
    async resetPassword() {},
    async createAuthUser() { return 'u' + Date.now().toString(36); },
    async get(path) { const [c, id] = path.split('/'); const v = data[c] && data[c][id]; return v ? { id, ...structuredClone(v) } : null; },
    watch(col, cb) { (watchers[col] = watchers[col] || []).push(cb); setTimeout(() => cb(list(col)), 0); return () => { watchers[col] = watchers[col].filter(x => x !== cb); }; },
    async query(col, field, value) { return list(col).filter(r => r[field] === value); },
    async recent(col, field, n) { return list(col).sort((a, b) => String(b[field]).localeCompare(String(a[field]))).slice(0, n); },
    async commit(ops) {
      const touched = new Set();
      for (const o of ops) {
        const [c, id] = o.path.split('/');
        data[c] = data[c] || {};
        if (o.op === 'delete') delete data[c][id];
        else if (o.op === 'merge') data[c][id] = deepMerge(data[c][id], clean(o.data));
        else data[c][id] = clean(o.data);
        touched.add(c);
      }
      save();
      touched.forEach(fire);
    },
    async nextSeq(key) {
      data.counters = data.counters || {};
      const n = ((data.counters[key] || {}).n || 0) + 1;
      data.counters[key] = { n };
      save();
      return n;
    },
  };
}
