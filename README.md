# 💬 دردشة مباشرة — دليل الإعداد الكامل

## هيكل المشروع
```
chat-app/
├── index.html              ← الصفحة الرئيسية
├── css/
│   └── style.css           ← جميع التنسيقات
└── js/
    ├── firebase-config.js  ← ← ← إعدادات Firebase (عدّل هذا الملف)
    └── app.js              ← منطق التطبيق
```

---

## الخطوة 1 — إنشاء مشروع Firebase

1. اذهب إلى [https://console.firebase.google.com](https://console.firebase.google.com)
2. اضغط **"Add project"** وأعطِه اسماً
3. يمكنك تعطيل Google Analytics إذا أردت
4. انتظر حتى ينتهي الإنشاء

---

## الخطوة 2 — إعداد Anonymous Authentication

1. في قائمة Firebase Console → **Authentication**
2. اضغط **"Get started"**
3. اختر **"Anonymous"** وفعّله (Enable)
4. اضغط **Save**

---

## الخطوة 3 — إنشاء Realtime Database

1. في القائمة → **Realtime Database**
2. اضغط **"Create Database"**
3. اختر موقع الخادم (مثلاً `us-central1`)
4. اختر **"Start in test mode"** مبدئياً (سنغيّر القواعد لاحقاً)

### قواعد قاعدة البيانات (مهم جداً!)

اذهب إلى **Realtime Database → Rules** والصق هذا:

```json
{
  "rules": {
    "messages": {
      ".read": "auth != null",
      ".write": "auth != null",
      "$messageId": {
        ".validate": "newData.hasChildren(['text','uid','timestamp','username'])"
      }
    },
    "users": {
      ".read": "auth != null",
      "$uid": {
        ".write": "$uid === auth.uid",
        ".read": "auth != null"
      }
    },
    "typing": {
      ".read": "auth != null",
      "$uid": {
        ".write": "$uid === auth.uid"
      }
    }
  }
}
```

اضغط **Publish** بعد اللصق.

---

## الخطوة 4 — نسخ إعدادات Firebase

1. في Firebase Console → **Project Settings** (⚙️)
2. انزل إلى قسم **"Your apps"**
3. اضغط **"Add app"** ← اختر **Web** (</>) وأعطِه اسماً
4. ستظهر لك كتلة `firebaseConfig` — انسخها
5. افتح ملف `js/firebase-config.js` واستبدل القيم:

```js
export const firebaseConfig = {
  apiKey:            "AIzaSy...",      // ← ضع قيمتك هنا
  authDomain:        "my-app.firebaseapp.com",
  databaseURL:       "https://my-app-default-rtdb.firebaseio.com",
  projectId:         "my-app",
  storageBucket:     "my-app.appspot.com",
  messagingSenderId: "123456789",
  appId:             "1:123:web:abc"
};
```

> **تأكد من وجود `databaseURL`** — هذا هو المهم للـ Realtime Database

---

## الخطوة 5 — تشغيل المشروع

### طريقة 1: خادم محلي (مستحسن)
```bash
# إذا كان لديك Python
python -m http.server 3000

# أو Node.js
npx serve .

# أو VS Code → Live Server extension
```
ثم افتح: `http://localhost:3000`

### طريقة 2: رفع الملفات
ارفع المجلد كاملاً على أي استضافة (Netlify, Vercel, GitHub Pages)

---

## مزايا التطبيق

| الميزة | التفاصيل |
|--------|----------|
| ✅ رسائل لحظية | تصل فوراً لجميع المتصلين |
| ✅ تسجيل مجهول | تلقائي بدون حساب |
| ✅ مؤشر الكتابة | يظهر عند كتابة الآخرين |
| ✅ صورة شخصية | رفع من الجهاز + أفاتار تلقائي |
| ✅ تغيير الاسم | قابل للتعديل في أي وقت |
| ✅ قائمة المتصلين | تتحدث آنياً |
| ✅ حالة الاتصال | مؤشر واضح في الأعلى |
| ✅ دعم الموبايل | تصميم متجاوب كامل |
| ✅ معالجة الأخطاء | رسائل واضحة للمستخدم |

---

## حل المشاكل الشائعة

### ❌ "Permission denied"
→ راجع قواعد قاعدة البيانات في الخطوة 3

### ❌ "databaseURL not found"
→ تأكد أن `databaseURL` موجود في `firebase-config.js`

### ❌ الرسائل لا تظهر للآخرين
→ تأكد أن Anonymous Auth مفعّل

### ❌ خطأ CORS
→ افتح الملف عبر خادم (localhost) وليس مباشرةً كـ file://
