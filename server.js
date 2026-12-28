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

// 25 خدمة إيواء جاهزة
const shelterServices = [
  { name: "مخيم إيواء الأمل - دير البلح", category: "إيواء", area: "دير البلح", address: "بالقرب من دوار أبو العطا", status: "متاح", hours: "24 ساعة", phone: "0590000101", description: "خيام إيواء مجهزة للعائلات النازحة مع نقاط مياه وخدمات صرف صحي أساسية." },
  { name: "مدرسة ذكور النصيرات الإعدادية", category: "إيواء", area: "النصيرات", address: "مخيم 2 - شارع العيادة", status: "ممتلئ جزئياً", hours: "24 ساعة", phone: "0590000102", description: "مركز إيواء مدرسي يوفر فصولاً دراسية مخصصة للعائلات مع توزيع دوري للمياه." },
  { name: "مخيم النور للإيواء - المواصي", category: "إيواء", area: "خانيونس", address: "مواصي خانيونس - منطقة أصداء", status: "متاح", hours: "24 ساعة", phone: "0590000103", description: "مساحة مخصصة للخيام مزودة بإنارة شمسية ونقطة طبية أولية." },
  { name: "مركز إيواء مدرسة الفاخورة", category: "إيواء", area: "جباليا", address: "مخيم جباليا - منطقة الفاخورة", status: "مزدحم", hours: "24 ساعة", phone: "0590000104", description: "مركز إيواء رئيسي يستقبل العائلات النازحة مع خدمات دعم نفسي للأطفال." },
  { name: "مخيم الرحمة - الزوايدة", category: "إيواء", area: "الوسطى", address: "شارع صلاح الدين - مدخل الزوايدة", status: "متاح", hours: "24 ساعة", phone: "0590000105", description: "مخيم خيام منظم يحتوي على حمامات مشتركة ومطبخ جماعي." },
  { name: "مدرسة بنات المغازي الابتدائية", category: "إيواء", area: "المغازي", address: "وسط مخيم المغازي", status: "ممتلئ جزئياً", hours: "24 ساعة", phone: "0590000106", description: "مأوى مؤقت للعائلات مزود بخزانات مياه للشرب والاستخدام اليومي." },
  { name: "مخيم السلام - مواصي رفح", category: "إيواء", area: "رفح", address: "الشارع الساحلي - منطقة المواصي", status: "متاح", hours: "24 ساعة", phone: "0590000107", description: "مخيم إيواء يضم خياماً عائلية ونقطة شحن هواتف بالطاقة الشمسية." },
  { name: "مدرسة الرمال الإعدادية", category: "إيواء", area: "غزة", address: "حي الرمال - بالقرب من مفترق السرايا", status: "مزدحم", hours: "24 ساعة", phone: "0590000108", description: "مركز إيواء يستضيف عشرات العائلات مع توفير نقاط شحن كهرباء محدودة." },
  { name: "مخيم البريج الغربي للإيواء", category: "إيواء", area: "البريج", address: "المنطقة الغربية - بالقرب من السكة", status: "متاح", hours: "24 ساعة", phone: "0590000109", description: "تجمع خيام مزود بخدمات النظافة اليومية ونقاط تعبئة مياه محلاة." },
  { name: "مركز إيواء جامعة الأقصى", category: "إيواء", area: "خانيونس", address: "المواصي - مقر الجامعة", status: "ممتلئ جزئياً", hours: "24 ساعة", phone: "0590000110", description: "مبنى ومحيط واسع يضم غرفاً وخياماً للعائلات النازحة مع خدمات تعليمية للأطفال." },
  { name: "مخيم الإحسان - دير البلح", category: "إيواء", area: "دير البلح", address: "شارع البركة - بالقرب من المسجد", status: "متاح", hours: "24 ساعة", phone: "0590000111", description: "خيام معزولة نسبياً عن المطر ومزودة بفرش وبطانيات أساسية." },
  { name: "مدرسة تل الهوى الأساسية", category: "إيواء", area: "غزة", address: "حي تل الهوى - شارع 8", status: "ممتلئ جزئياً", hours: "24 ساعة", phone: "0590000112", description: "مركز إيواء يوفر الحماية الأساسية ومياه الاستخدام المنزلي." },
  { name: "مخيم العودة - القرارة", category: "إيواء", area: "خانيونس", address: "القرارة - بالقرب من الشارع العام", status: "متاح", hours: "24 ساعة", phone: "0590000113", description: "مساحة مجهزة لتركيب الخيام مع وجود متطوعين لتنظيم المساعدات." },
  { name: "مركز إيواء مدرسة أبو عاصي", category: "إيواء", area: "غزة", address: "مخيم الشاطئ", status: "مزدحم", hours: "24 ساعة", phone: "0590000114", description: "مركز إيواء مكتظ يخدم أهالي المنطقة الغربية مع نقطة إسعاف أولي." },
  { name: "مخيم التضامن - النصيرات", category: "إيواء", area: "النصيرات", address: "غرب النصيرات - بالقرب من الشاطئ", status: "متاح", hours: "24 ساعة", phone: "0590000115", description: "مخيم بحري يوفر مساحات خيام جيدة التهوية ودورات مياه متنقلة." },
  { name: "مدرسة ذكور عبسان الكبيرة", category: "إيواء", area: "خانيونس", address: "عبسان الكبيرة - الشارع الرئيسي", status: "ممتلئ جزئياً", hours: "24 ساعة", phone: "0590000116", description: "مأوى مدرسي مجهز بخزانات مياه ونقطة توزيع طرود غذائية." },
  { name: "مخيم الشفاء المؤقت - غزة", category: "إيواء", area: "غزة", address: "محيط منطقة الوحدة", status: "ممتلئ جزئياً", hours: "24 ساعة", phone: "0590000117", description: "خيام إيواء قريبة من المرافق الصحية للعائلات التي تضم مرضى وكبار سن." },
  { name: "مركز إيواء مدرسة بنات رفح", category: "إيواء", area: "رفح", address: "وسط مدينة رفح", status: "مزدحم", hours: "24 ساعة", phone: "0590000118", description: "مركز إيواء قديم يضم عائلات متعددة مع إشراف من لجان الإغاثة المحلية." },
  { name: "مخيم الفجر - الزوايدة", category: "إيواء", area: "الوسطى", address: "غرب الزوايدة - شارع البحر", status: "متاح", hours: "24 ساعة", phone: "0590000119", description: "مخيم هادئ نسبياً ومناسب للعائلات، تتوفر فيه خدمة تعبئة المياه يومياً." },
  { name: "مدرسة بنات بيت لاهيا", category: "إيواء", area: "شمال غزة", address: "مشروع بيت لاهيا", status: "ممتلئ جزئياً", hours: "24 ساعة", phone: "0590000120", description: "مأوى مدرسي يخدم النازحين في شمال القطاع مع نقطة مياه مركزية." },
  { name: "مخيم الوئام - دير البلح", category: "إيواء", area: "دير البلح", address: "منطقة المزرعة - جنوب دير البلح", status: "متاح", hours: "24 ساعة", phone: "0590000121", description: "مخيم جديد يضم خياماً مقاومة للرياح ومكاناً آمناً للعب الأطفال." },
  { name: "مركز إيواء مدرسة خزاعة", category: "إيواء", area: "خانيونس", address: "بلدة خزاعة - الشارع العام", status: "ممتلئ جزئياً", hours: "24 ساعة", phone: "0590000122", description: "مركز إيواء محلي يوفر المأوى المؤقت وتنسيق توزيع البطانيات والفرش." },
  { name: "مخيم الأصدقاء - النصيرات", category: "إيواء", area: "النصيرات", address: "المخيم الجديد - بالقرب من المخبز", status: "متاح", hours: "24 ساعة", phone: "0590000123", description: "تجمع خيام منظم قريب من الأسواق الشعبية والمخابز." },
  { name: "مدرسة الشجاعية الأساسية", category: "إيواء", area: "غزة", address: "حي الشجاعية - شارع المنصورة", status: "مزدحم", hours: "24 ساعة", phone: "0590000124", description: "مركز إيواء يستضيف عائلات المنطقة الشرقية مع توفر مياه آبار." },
  { name: "مخيم الحياة - مواصي خانيونس", category: "إيواء", area: "خانيونس", address: "المواصي - بالقرب من البحر", status: "متاح", hours: "24 ساعة", phone: "0590000125", description: "مخيم مجهز بدورات مياه حديثة نسبياً وتوزيع منتظم للمياه والخبز." }
];

// مسار لإضافة الـ 25 خدمة إيواء إلى Firestore مرة واحدة فقط
app.get("/api/seed-shelters", wrap(async (req, res) => {
  const existing = await col.where("category", "==", "إيواء").get();
  if (!existing.empty) {
    return res.json({ message: "خدمات الإيواء مضافة مسبقاً!", count: existing.size });
  }
  const batch = admin.firestore().batch();
  shelterServices.forEach(service => {
    const docRef = col.doc();
    batch.set(docRef, stamp(service));
  });
  await batch.commit();
  res.json({ message: "تمت إضافة 25 خدمة إيواء بنجاح إلى Firestore!", count: shelterServices.length });
}));

// مسار مؤقت لتوحيد أسماء المناطق والحالات لخدمات الإيواء
app.get("/api/fix-shelters", wrap(async (req, res) => {
  const snapshot = await col.where("category", "==", "إيواء").get();
  if (snapshot.empty) {
    return res.json({ message: "لا توجد خدمات إيواء لتعديلها" });
  }

  const areaMap = {
    "غزة": "مدينة غزة",
    "خانيونس": "خان يونس",
    "جباليا": "شمال غزة",
    "دير البلح": "الوسطى",
    "النصيرات": "الوسطى",
    "البريج": "الوسطى",
    "المغازي": "الوسطى"
  };

  const statusMap = {
    "متاح": "متاحة",
    "ممتلئ جزئياً": "محدودة",
    "مزدحم": "محدودة"
  };

  const batch = admin.firestore().batch();
  let updatedCount = 0;

  snapshot.docs.forEach(doc => {
    const data = doc.data();
    const updates = {};

    if (areaMap[data.area]) updates.area = areaMap[data.area];
    if (statusMap[data.status]) updates.status = statusMap[data.status];

    if (Object.keys(updates).length > 0) {
      batch.update(doc.ref, updates);
      updatedCount++;
    }
  });

  await batch.commit();
  res.json({ message: "تم توحيد المناطق والحالات بنجاح!", updatedCount });
}));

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