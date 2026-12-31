import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import cookieParser from 'cookie-parser';
import express from 'express';
import { getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const configPath = path.join(__dirname, 'firebase-applet-config.json');
const firebaseConfig = JSON.parse(fs.readFileSync(configPath, 'utf8'));

const adminApp = getApps().length
  ? getApps()[0]
  : initializeApp({ projectId: firebaseConfig.projectId });

const db = getFirestore(adminApp, firebaseConfig.firestoreDatabaseId);
const adminAuth = getAuth(adminApp);

const DEFAULT_PASSCODE_HASH =
  process.env.SECRET_PASSCODE_HASH ||
  'museum-of-us-2027-maroua:c963501f838d9eaa0820312346d0a15f5337a8662328ce45bd8d1c4cdd846492';

const SESSION_SECRET =
  process.env.SESSION_SECRET ||
  crypto
    .createHash('sha256')
    .update(`${firebaseConfig.projectId}:${firebaseConfig.appId}:museum-session`)
    .digest('hex');

const DEFAULT_CURATOR_EMAIL = (
  process.env.CURATOR_EMAIL || 'aymenkudo20@gmail.com'
).toLowerCase();

const app = express();
app.use(express.json({ limit: '12mb' }));
app.use(cookieParser());

function hashPasscode(passcode, salt = crypto.randomBytes(12).toString('hex')) {
  const digest = crypto
    .createHash('sha256')
    .update(`${salt}:${passcode}`)
    .digest('hex');
  return `${salt}:${digest}`;
}

function verifyPasscode(candidate, storedHash) {
  if (!candidate || !storedHash || !storedHash.includes(':')) return false;
  const [salt, expectedHex] = storedHash.split(':');
  const candidateHex = crypto
    .createHash('sha256')
    .update(`${salt}:${candidate.trim()}`)
    .digest('hex');
  const a = Buffer.from(candidateHex, 'hex');
  const b = Buffer.from(expectedHex, 'hex');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

function signSecretCookie(expMs) {
  const payload = Buffer.from(JSON.stringify({ exp: expMs, v: 1 })).toString('base64url');
  const sig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(payload)
    .digest('base64url');
  return `${payload}.${sig}`;
}

function verifySecretCookie(token) {
  if (!token || typeof token !== 'string' || !token.includes('.')) return false;
  const [payload, sig] = token.split('.');
  const expectedSig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(payload)
    .digest('base64url');
  const a = Buffer.from(sig);
  const b = Buffer.from(expectedSig);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return false;
  try {
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    return typeof parsed.exp === 'number' && parsed.exp > Date.now();
  } catch {
    return false;
  }
}

const INITIAL_EXHIBITS = [
  {
    id: 'seed-r1-1',
    roomId: 'room-01',
    title: 'The First Spark',
    subtitle: 'Exhibition Plaque 01 · Awaiting Your Date',
    story:
      'Reserved for the very first memory of when your paths crossed. Open the Curator Studio to place the exact date, photograph, and words from that day.',
    imageData: '',
    displayOrder: 1,
    isPlaceholder: true,
  },
  {
    id: 'seed-r1-2',
    roomId: 'room-01',
    title: 'Our First Real Conversation',
    subtitle: 'Exhibition Plaque 02 · Awaiting Your Words',
    story:
      'A quiet pedestal waiting for the moment you realized talking to Maroua felt different from anyone else in the world.',
    imageData: '',
    displayOrder: 2,
    isPlaceholder: true,
  },
  {
    id: 'seed-r2-1',
    roomId: 'room-02',
    title: 'Frame I — A Moment Worth Keeping',
    subtitle: 'Gallery Frame 01 · Upload in Curator Studio',
    story:
      'Every photograph in this room holds a story only you know. Upload your favorite pictures of Maroua and write what you remember about each day.',
    imageData: '',
    displayOrder: 1,
    isPlaceholder: true,
  },
  {
    id: 'seed-r2-2',
    roomId: 'room-02',
    title: 'Frame II — Light in Her Eyes',
    subtitle: 'Gallery Frame 02 · Upload in Curator Studio',
    story:
      'Space reserved for a candid frame where her smile lit up the entire room.',
    imageData: '',
    displayOrder: 2,
    isPlaceholder: true,
  },
  {
    id: 'seed-r4-1',
    roomId: 'room-04',
    title: 'Mended in Gold',
    subtitle: 'Kintsugi Archive · Resilience',
    story:
      'Even on the hardest days, choosing each other turned every crack into gold. Add the real milestones where your patience and love held firm.',
    imageData: '',
    displayOrder: 1,
    isPlaceholder: true,
  },
  {
    id: 'seed-r5-1',
    roomId: 'room-05',
    title: 'Our Dream Home',
    subtitle: 'Blueprint I · Future Horizon',
    story:
      'Morning light through tall windows, peaceful evenings, and a home built around warmth, laughter, and safety.',
    imageData: '',
    displayOrder: 1,
    isPlaceholder: true,
  },
  {
    id: 'seed-r5-2',
    roomId: 'room-05',
    title: 'Journeys Waiting for Us',
    subtitle: 'Blueprint II · Horizon 2027 & Beyond',
    story:
      'Pin the cities, coastlines, and quiet places you want to discover hand in hand with Maroua.',
    imageData: '',
    displayOrder: 2,
    isPlaceholder: true,
  },
];

const INITIAL_CAPSULES = [
  {
    id: 'capsule-opening-2027',
    title: 'Opening Night — Welcome to 2027',
    occasion: 'Museum Inauguration',
    unlockDate: '2026-12-31',
    sealLabel: 'OPENED',
    message:
      'My dearest Maroua, welcome to a museum built only for you. Every room here exists because of how deeply you are loved — today, throughout 2027, and for every year still ahead of us.',
  },
  {
    id: 'capsule-spring-2027',
    title: 'A Note for Spring',
    occasion: 'Spring 2027 Capsule',
    unlockDate: '2027-03-21',
    sealLabel: 'SPRING 2027',
    message:
      'May this season bring you peace, laughter, and reminders of how proud I am to walk beside you.',
  },
  {
    id: 'capsule-anniversary-2027',
    title: 'When October Arrives',
    occasion: 'Special Milestone · 2027',
    unlockDate: '2027-10-23',
    sealLabel: '23 · 10',
    message:
      'Some dates change a life forever. Thank you for being my safe place, my light, and my favorite story.',
  },
  {
    id: 'capsule-yearend-2027',
    title: 'Looking Back on 2027',
    occasion: 'Year-End Reflection',
    unlockDate: '2027-12-31',
    sealLabel: 'DEC 2027',
    message:
      'Another year lived together — and whatever it held, choosing you remains the easiest decision of my life.',
  },
];

const INITIAL_SECRET = {
  passcodeHash: DEFAULT_PASSCODE_HASH,
  letterTitle: 'To My Maroua',
  letterBody:
    'My beloved Maroua,\n\nIf you are reading this inside the Secret Exhibition, then you entered the key that only belongs to us.\n\nThis space was created so you never forget what you mean to me: you are my peace after long days, my favorite voice in the world, and the home my heart always returns to.\n\nReplace or expand this letter anytime in your Curator Studio with your own personal words for her.',
  videoUrl: '',
  videoCaption: 'A personal message recorded just for you.',
  finalSurpriseTitle: 'One Final Promise',
  finalSurpriseBody:
    'No matter how many years pass, I will keep building spaces for your joy, protecting your peace, and choosing you in every season of our lives.',
};

let seededPromise = null;

async function ensureSeeded() {
  if (seededPromise) return seededPromise;
  seededPromise = (async () => {
    try {
      const exSnap = await db.collection('museum_exhibits').limit(1).get();
      if (exSnap.empty) {
        const batch = db.batch();
        const now = new Date().toISOString();
        for (const item of INITIAL_EXHIBITS) {
          const { id, ...rest } = item;
          batch.set(db.collection('museum_exhibits').doc(id), {
            ...rest,
            updatedAt: now,
          });
        }
        await batch.commit();
      }

      const capSnap = await db.collection('museum_capsules').limit(1).get();
      if (capSnap.empty) {
        const batch = db.batch();
        const now = new Date().toISOString();
        for (const cap of INITIAL_CAPSULES) {
          const { id, ...rest } = cap;
          batch.set(db.collection('museum_capsules').doc(id), {
            ...rest,
            updatedAt: now,
          });
        }
        await batch.commit();
      }

      const secRef = db.collection('museum_secret').doc('main');
      const secDoc = await secRef.get();
      if (!secDoc.exists) {
        await secRef.set({
          ...INITIAL_SECRET,
          updatedAt: new Date().toISOString(),
        });
      }

      const cfgRef = db.collection('museum_config').doc('curator');
      const cfgDoc = await cfgRef.get();
      if (!cfgDoc.exists) {
        await cfgRef.set({
          curatorUid: '',
          curatorEmail: DEFAULT_CURATOR_EMAIL,
          recipientName: 'Maroua',
          editionLabel: '2027 Edition',
          updatedAt: new Date().toISOString(),
        });
      }
    } catch (err) {
      seededPromise = null;
      throw err;
    }
  })();
  return seededPromise;
}

async function verifyBearerUser(req) {
  const header = req.headers.authorization || '';
  if (!header.startsWith('Bearer ')) return null;
  const idToken = header.slice(7).trim();
  if (!idToken) return null;
  try {
    return await adminAuth.verifyIdToken(idToken);
  } catch {
    return null;
  }
}

async function isCuratorUser(decoded) {
  if (!decoded) return false;
  const cfgSnap = await db.collection('museum_config').doc('curator').get();
  if (!cfgSnap.exists) return false;
  const cfg = cfgSnap.data() || {};
  if (cfg.curatorUid && cfg.curatorUid === decoded.uid) return true;
  if (
    cfg.curatorEmail &&
    decoded.email &&
    cfg.curatorEmail.toLowerCase() === decoded.email.toLowerCase()
  ) {
    if (!cfg.curatorUid) {
      await cfgSnap.ref.update({
        curatorUid: decoded.uid,
        updatedAt: new Date().toISOString(),
      });
    }
    return true;
  }
  return false;
}

async function requireCurator(req, res, next) {
  try {
    await ensureSeeded();
    const decoded = await verifyBearerUser(req);
    if (!decoded) {
      return res.status(401).json({ error: 'Authentication required.' });
    }
    const allowed = await isCuratorUser(decoded);
    if (!allowed) {
      return res.status(403).json({ error: 'Curator permission required.' });
    }
    req.user = decoded;
    return next();
  } catch (err) {
    console.error('Curator auth error:', err);
    return res.status(500).json({ error: 'Authentication check failed.' });
  }
}

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, service: 'museum-of-us', edition: '2027' });
});

app.get('/api/museum', async (_req, res) => {
  try {
    await ensureSeeded();
    const [exSnap, capSnap, cfgSnap] = await Promise.all([
      db.collection('museum_exhibits').orderBy('displayOrder', 'asc').get(),
      db.collection('museum_capsules').orderBy('unlockDate', 'asc').get(),
      db.collection('museum_config').doc('curator').get(),
    ]);

    const todayIso = new Date().toISOString().slice(0, 10);

    const exhibits = exSnap.docs
      .map((d) => ({ id: d.id, ...d.data() }))
      .filter((item) => item.roomId !== 'secret');

    const capsules = capSnap.docs.map((d) => {
      const data = d.data();
      const unlocked = Boolean(data.unlockDate && data.unlockDate <= todayIso);
      return {
        id: d.id,
        title: data.title,
        occasion: data.occasion || '',
        unlockDate: data.unlockDate,
        sealLabel: data.sealLabel || '2027',
        unlocked,
        message: unlocked ? data.message : null,
      };
    });

    const cfg = cfgSnap.exists ? cfgSnap.data() : {};
    res.json({
      recipientName: cfg.recipientName || 'Maroua',
      editionLabel: cfg.editionLabel || '2027 Edition',
      exhibits,
      capsules,
    });
  } catch (err) {
    console.error('GET /api/museum error:', err);
    res.status(500).json({ error: 'Unable to load museum exhibition data.' });
  }
});

async function buildSecretPayload() {
  const [secDoc, exSnap] = await Promise.all([
    db.collection('museum_secret').doc('main').get(),
    db
      .collection('museum_exhibits')
      .where('roomId', '==', 'secret')
      .get(),
  ]);
  const sec = secDoc.exists ? secDoc.data() : INITIAL_SECRET;
  const exhibits = exSnap.docs
    .map((d) => ({ id: d.id, ...d.data() }))
    .sort((a, b) => (a.displayOrder || 0) - (b.displayOrder || 0));

  return {
    letterTitle: sec.letterTitle || INITIAL_SECRET.letterTitle,
    letterBody: sec.letterBody || INITIAL_SECRET.letterBody,
    videoUrl: sec.videoUrl || '',
    videoCaption: sec.videoCaption || INITIAL_SECRET.videoCaption,
    finalSurpriseTitle: sec.finalSurpriseTitle || INITIAL_SECRET.finalSurpriseTitle,
    finalSurpriseBody: sec.finalSurpriseBody || INITIAL_SECRET.finalSurpriseBody,
    exhibits,
  };
}

app.post('/api/secret/unlock', async (req, res) => {
  try {
    await ensureSeeded();
    const { passcode } = req.body || {};
    const secDoc = await db.collection('museum_secret').doc('main').get();
    const storedHash =
      (secDoc.exists && secDoc.data()?.passcodeHash) || DEFAULT_PASSCODE_HASH;

    if (!verifyPasscode(String(passcode || ''), storedHash)) {
      return res.status(401).json({ error: 'Incorrect vault key.' });
    }

    const token = signSecretCookie(Date.now() + 1000 * 60 * 60 * 12);
    res.cookie('museum_secret_session', token, {
      httpOnly: true,
      sameSite: 'lax',
      secure: Boolean(process.env.K_SERVICE),
      maxAge: 1000 * 60 * 60 * 12,
    });

    const payload = await buildSecretPayload();
    return res.json({ unlocked: true, secret: payload });
  } catch (err) {
    console.error('POST /api/secret/unlock error:', err);
    return res.status(500).json({ error: 'Failed to unlock secret exhibition.' });
  }
});

app.get('/api/secret/content', async (req, res) => {
  try {
    await ensureSeeded();
    const cookieToken = req.cookies?.museum_secret_session;
    let authorized = verifySecretCookie(cookieToken);
    if (!authorized) {
      const decoded = await verifyBearerUser(req);
      authorized = await isCuratorUser(decoded);
    }
    if (!authorized) {
      return res.status(401).json({ unlocked: false });
    }
    const payload = await buildSecretPayload();
    return res.json({ unlocked: true, secret: payload });
  } catch (err) {
    console.error('GET /api/secret/content error:', err);
    return res.status(500).json({ error: 'Failed to load secret exhibition.' });
  }
});

app.post('/api/secret/lock', (_req, res) => {
  res.clearCookie('museum_secret_session');
  res.json({ ok: true });
});

app.get('/api/admin/status', async (req, res) => {
  try {
    await ensureSeeded();
    const decoded = await verifyBearerUser(req);
    if (!decoded) {
      return res.status(401).json({ authenticated: false, isCurator: false });
    }
    const allowed = await isCuratorUser(decoded);
    return res.json({
      authenticated: true,
      isCurator: allowed,
      email: decoded.email || null,
      uid: decoded.uid,
    });
  } catch (err) {
    console.error('GET /api/admin/status error:', err);
    return res.status(500).json({ error: 'Failed to check curator status.' });
  }
});

app.post('/api/admin/claim', async (req, res) => {
  try {
    await ensureSeeded();
    const decoded = await verifyBearerUser(req);
    if (!decoded) {
      return res.status(401).json({ error: 'Authentication required.' });
    }
    const { passcode } = req.body || {};
    const secDoc = await db.collection('museum_secret').doc('main').get();
    const storedHash =
      (secDoc.exists && secDoc.data()?.passcodeHash) || DEFAULT_PASSCODE_HASH;

    if (!verifyPasscode(String(passcode || ''), storedHash)) {
      return res.status(403).json({ error: 'Invalid curator vault passcode.' });
    }

    await db.collection('museum_config').doc('curator').set(
      {
        curatorUid: decoded.uid,
        curatorEmail: (decoded.email || '').toLowerCase(),
        recipientName: 'Maroua',
        editionLabel: '2027 Edition',
        updatedAt: new Date().toISOString(),
      },
      { merge: true }
    );

    return res.json({ claimed: true, isCurator: true });
  } catch (err) {
    console.error('POST /api/admin/claim error:', err);
    return res.status(500).json({ error: 'Failed to verify curator ownership.' });
  }
});

app.get('/api/admin/dashboard', requireCurator, async (_req, res) => {
  try {
    const [exSnap, capSnap, secDoc, cfgDoc] = await Promise.all([
      db.collection('museum_exhibits').orderBy('displayOrder', 'asc').get(),
      db.collection('museum_capsules').orderBy('unlockDate', 'asc').get(),
      db.collection('museum_secret').doc('main').get(),
      db.collection('museum_config').doc('curator').get(),
    ]);

    const sec = secDoc.exists ? secDoc.data() : {};
    res.json({
      exhibits: exSnap.docs.map((d) => ({ id: d.id, ...d.data() })),
      capsules: capSnap.docs.map((d) => ({ id: d.id, ...d.data() })),
      secret: {
        letterTitle: sec.letterTitle || INITIAL_SECRET.letterTitle,
        letterBody: sec.letterBody || INITIAL_SECRET.letterBody,
        videoUrl: sec.videoUrl || '',
        videoCaption: sec.videoCaption || INITIAL_SECRET.videoCaption,
        finalSurpriseTitle: sec.finalSurpriseTitle || INITIAL_SECRET.finalSurpriseTitle,
        finalSurpriseBody: sec.finalSurpriseBody || INITIAL_SECRET.finalSurpriseBody,
      },
      config: cfgDoc.exists ? cfgDoc.data() : {},
    });
  } catch (err) {
    console.error('GET /api/admin/dashboard error:', err);
    res.status(500).json({ error: 'Failed to load curator dashboard.' });
  }
});

app.post('/api/admin/exhibits', requireCurator, async (req, res) => {
  try {
    const { id, roomId, title, subtitle, story, imageData, displayOrder, isPlaceholder } =
      req.body || {};
    if (!roomId || !title || !story) {
      return res.status(400).json({ error: 'roomId, title, and story are required.' });
    }
    const validRooms = ['room-01', 'room-02', 'room-03', 'room-04', 'room-05', 'room-06', 'room-07', 'secret'];
    if (!validRooms.includes(roomId)) {
      return res.status(400).json({ error: 'Invalid roomId.' });
    }
    const docData = {
      roomId: String(roomId),
      title: String(title).slice(0, 160),
      subtitle: String(subtitle || '').slice(0, 160),
      story: String(story).slice(0, 5000),
      imageData: String(imageData || '').slice(0, 700000),
      displayOrder: Number.isFinite(Number(displayOrder)) ? Number(displayOrder) : 10,
      isPlaceholder: Boolean(isPlaceholder),
      updatedAt: new Date().toISOString(),
    };

    if (id && typeof id === 'string') {
      await db.collection('museum_exhibits').doc(id).set(docData, { merge: true });
      return res.json({ id, ...docData });
    }
    const created = await db.collection('museum_exhibits').add(docData);
    return res.status(201).json({ id: created.id, ...docData });
  } catch (err) {
    console.error('POST /api/admin/exhibits error:', err);
    return res.status(500).json({ error: 'Failed to save exhibit.' });
  }
});

app.delete('/api/admin/exhibits/:id', requireCurator, async (req, res) => {
  try {
    await db.collection('museum_exhibits').doc(req.params.id).delete();
    res.json({ deleted: true });
  } catch (err) {
    console.error('DELETE /api/admin/exhibits error:', err);
    res.status(500).json({ error: 'Failed to delete exhibit.' });
  }
});

app.post('/api/admin/capsules', requireCurator, async (req, res) => {
  try {
    const { id, title, occasion, unlockDate, message, sealLabel } = req.body || {};
    if (!title || !unlockDate || !message) {
      return res.status(400).json({ error: 'title, unlockDate, and message are required.' });
    }
    const docData = {
      title: String(title).slice(0, 160),
      occasion: String(occasion || '').slice(0, 120),
      unlockDate: String(unlockDate).slice(0, 32),
      message: String(message).slice(0, 6000),
      sealLabel: String(sealLabel || '2027').slice(0, 40),
      updatedAt: new Date().toISOString(),
    };
    if (id && typeof id === 'string') {
      await db.collection('museum_capsules').doc(id).set(docData, { merge: true });
      return res.json({ id, ...docData });
    }
    const created = await db.collection('museum_capsules').add(docData);
    return res.status(201).json({ id: created.id, ...docData });
  } catch (err) {
    console.error('POST /api/admin/capsules error:', err);
    return res.status(500).json({ error: 'Failed to save time capsule.' });
  }
});

app.delete('/api/admin/capsules/:id', requireCurator, async (req, res) => {
  try {
    await db.collection('museum_capsules').doc(req.params.id).delete();
    res.json({ deleted: true });
  } catch (err) {
    console.error('DELETE /api/admin/capsules error:', err);
    res.status(500).json({ error: 'Failed to delete capsule.' });
  }
});

app.put('/api/admin/secret', requireCurator, async (req, res) => {
  try {
    const {
      letterTitle,
      letterBody,
      videoUrl,
      videoCaption,
      finalSurpriseTitle,
      finalSurpriseBody,
      newPasscode,
    } = req.body || {};

    const update = {
      letterTitle: String(letterTitle || INITIAL_SECRET.letterTitle).slice(0, 160),
      letterBody: String(letterBody || INITIAL_SECRET.letterBody).slice(0, 10000),
      videoUrl: String(videoUrl || '').slice(0, 1000),
      videoCaption: String(videoCaption || '').slice(0, 500),
      finalSurpriseTitle: String(
        finalSurpriseTitle || INITIAL_SECRET.finalSurpriseTitle
      ).slice(0, 160),
      finalSurpriseBody: String(
        finalSurpriseBody || INITIAL_SECRET.finalSurpriseBody
      ).slice(0, 4000),
      updatedAt: new Date().toISOString(),
    };

    if (newPasscode && String(newPasscode).trim().length >= 4) {
      update.passcodeHash = hashPasscode(String(newPasscode).trim());
    }

    await db.collection('museum_secret').doc('main').set(update, { merge: true });
    res.json({ saved: true });
  } catch (err) {
    console.error('PUT /api/admin/secret error:', err);
    res.status(500).json({ error: 'Failed to update secret exhibition.' });
  }
});

const distDir = path.join(__dirname, 'dist');
if (fs.existsSync(distDir)) {
  app.use(express.static(distDir));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api/')) return next();
    res.sendFile(path.join(distDir, 'index.html'));
  });
}

const PORT = Number(process.env.PORT || 8080);
const HOST = process.env.K_SERVICE ? '0.0.0.0' : '127.0.0.1';

app.listen(PORT, HOST, () => {
  console.log(`The Museum of Us listening on http://localhost:${PORT}`);
});
