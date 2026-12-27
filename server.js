const express = require("express");
const cors = require("cors");
const admin = require("firebase-admin");

admin.initializeApp({
  credential: admin.credential.cert(
    JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT))
});
const col = admin.firestore().collection("services");
const app = express();
app.use(cors(), express.json());

const wrap = fn => (req, res) => fn(req, res).catch(e => {
  console.error(e);
  res.status(500).json({error: "server error"});
});

async function auth(req, res, next) {
  try {
    const t = (req.headers.authorization || "").replace("Bearer ", "");
    const u = await admin.auth().verifyIdToken(t);
    if (u.uid !== process.env.ADMIN_UID) return res.sendStatus(403);
    next();
  } catch { res.sendStatus(401); }
}

const stamp = b => ({...b, updatedAt: new Date().toISOString()});

app.get("/api/services", wrap(async (req, res) => {
  const s = await col.get();
  res.json(s.docs.map(d => ({id: d.id, ...d.data()})));
}));
app.get("/api/services/:id", wrap(async (req, res) => {
  const d = await col.doc(req.params.id).get();
  if (!d.exists) return res.sendStatus(404);
  res.json({id: d.id, ...d.data()});
}));
app.post("/api/services", auth, wrap(async (req, res) => {
  const r = await col.add(stamp(req.body));
  res.status(201).json({id: r.id});
}));
app.put("/api/services/:id", auth, wrap(async (req, res) => {
  await col.doc(req.params.id).update(stamp(req.body));
  res.sendStatus(204);
}));
app.delete("/api/services/:id", auth, wrap(async (req, res) => {
  await col.doc(req.params.id).delete();
  res.sendStatus(204);
}));

app.listen(process.env.PORT || 3000);