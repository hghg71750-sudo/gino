// ============================================================
//  app.js  –  منطق التطبيق الرئيسي
// ============================================================
import { firebaseConfig } from "./firebase-config.js";
import {
  initializeApp
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import {
  getAuth,
  signInAnonymously,
  onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import {
  getDatabase,
  ref,
  push,
  onValue,
  onChildAdded,
  onChildChanged,
  onChildRemoved,
  set,
  remove,
  serverTimestamp,
  onDisconnect,
  query,
  orderByChild,
  limitToLast,
  get
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-database.js";

// ── تهيئة Firebase ──────────────────────────────────────────
const app  = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db   = getDatabase(app);

// ── حالة التطبيق ────────────────────────────────────────────
const state = {
  uid:          null,
  username:     null,
  avatar:       null,
  connected:    false,
  typingTimer:  null,
};

// ── عناصر DOM ───────────────────────────────────────────────
const dom = {
  // شاشة التحميل
  loadingScreen:    document.getElementById("loading-screen"),
  loadingMsg:       document.getElementById("loading-msg"),

  // واجهة الدردشة
  chatApp:          document.getElementById("chat-app"),

  // الشريط الجانبي
  sidebar:          document.getElementById("sidebar"),
  sidebarToggle:    document.getElementById("sidebar-toggle"),
  usersList:        document.getElementById("users-list"),
  onlineCount:      document.getElementById("online-count"),

  // معلومات المستخدم الحالي
  myAvatar:         document.getElementById("my-avatar"),
  myAvatarImg:      document.getElementById("my-avatar-img"),
  myUsername:       document.getElementById("my-username"),
  editUsernameBtn:  document.getElementById("edit-username-btn"),
  avatarUpload:     document.getElementById("avatar-upload"),

  // نافذة الرسائل
  messagesContainer: document.getElementById("messages-container"),
  typingIndicator:   document.getElementById("typing-indicator"),
  typingText:        document.getElementById("typing-text"),

  // إرسال الرسائل
  messageInput:     document.getElementById("message-input"),
  sendBtn:          document.getElementById("send-btn"),
  charCount:        document.getElementById("char-count"),

  // شريط الحالة
  connectionStatus: document.getElementById("connection-status"),
  connectionDot:    document.getElementById("connection-dot"),
  connectionLabel:  document.getElementById("connection-label"),

  // مودال تغيير الاسم
  usernameModal:    document.getElementById("username-modal"),
  usernameInput:    document.getElementById("username-input"),
  saveUsernameBtn:  document.getElementById("save-username-btn"),
  cancelUsernameBtn:document.getElementById("cancel-username-btn"),
};

// ── أسماء افتراضية عشوائية ──────────────────────────────────
const NAMES = [
  "نجم الصحراء","ريح البحر","ضوء القمر","برق الشتاء","نسيم الفجر",
  "صدى الجبال","لهيب النجوم","موج الحرية","سر الأعماق","طيف الغروب",
  "عاصفة الأمل","زهرة البرية","صوت الرعد","بريق الفجر","وهج الشمس"
];
const COLORS = [
  "#6366f1","#8b5cf6","#ec4899","#f59e0b","#10b981",
  "#3b82f6","#ef4444","#06b6d4","#84cc16","#f97316"
];

function randomName()  { return NAMES[Math.floor(Math.random() * NAMES.length)]; }
function randomColor() { return COLORS[Math.floor(Math.random() * COLORS.length)]; }
function initials(name){ return name.split(" ").map(w => w[0]).join("").slice(0,2).toUpperCase(); }

// ── توليد أفاتار نصي (SVG data URL) ────────────────────────
function textAvatar(name, color) {
  const txt = initials(name);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="40" height="40">
    <circle cx="20" cy="20" r="20" fill="${color}"/>
    <text x="50%" y="50%" dominant-baseline="central" text-anchor="middle"
      font-family="Arial,sans-serif" font-size="14" font-weight="bold" fill="#fff">${txt}</text>
  </svg>`;
  return "data:image/svg+xml;base64," + btoa(unescape(encodeURIComponent(svg)));
}

// ── تهيئة المستخدم في قاعدة البيانات ───────────────────────
async function initUser(uid) {
  const userRef  = ref(db, `users/${uid}`);
  const snap     = await get(userRef);
  const color    = randomColor();

  if (snap.exists()) {
    const data     = snap.val();
    state.username = data.username;
    state.avatar   = data.avatar || textAvatar(data.username, data.color || color);
    state.color    = data.color  || color;
  } else {
    state.username = randomName();
    state.color    = color;
    state.avatar   = textAvatar(state.username, color);
    await set(userRef, {
      username:  state.username,
      avatar:    state.avatar,
      color:     state.color,
      joinedAt:  serverTimestamp(),
    });
  }

  // تحديث حالة الاتصال
  const presenceRef  = ref(db, `users/${uid}/online`);
  const lastSeenRef  = ref(db, `users/${uid}/lastSeen`);
  await set(presenceRef, true);
  onDisconnect(presenceRef).set(false);
  onDisconnect(lastSeenRef).set(serverTimestamp());

  // تحديث الواجهة
  updateMyProfile();
}

function updateMyProfile() {
  dom.myAvatarImg.src    = state.avatar;
  dom.myUsername.textContent = state.username;
}

// ── الاستماع لقائمة المستخدمين ──────────────────────────────
function listenUsers() {
  const usersRef = ref(db, "users");
  onValue(usersRef, snap => {
    const users = snap.val() || {};
    renderUsers(users);
  });
}

function renderUsers(users) {
  const online = Object.entries(users).filter(([,u]) => u.online);
  dom.onlineCount.textContent = online.length;
  dom.usersList.innerHTML = "";

  online.forEach(([uid, user]) => {
    const isMe = uid === state.uid;
    const li   = document.createElement("li");
    li.className = "user-item" + (isMe ? " me" : "");

    const avatar = user.avatar || textAvatar(user.username, user.color || "#6366f1");
    li.innerHTML = `
      <div class="user-avatar-wrap">
        <img src="${avatar}" alt="${user.username}" class="user-avatar-img">
        <span class="user-status-dot"></span>
      </div>
      <span class="user-name">${user.username}${isMe ? " (أنت)" : ""}</span>
    `;
    dom.usersList.appendChild(li);
  });
}

// ── الاستماع للرسائل ────────────────────────────────────────
let firstLoad = true;

function listenMessages() {
  const msgQuery = query(
    ref(db, "messages"),
    orderByChild("timestamp"),
    limitToLast(100)
  );

  // تحميل الرسائل السابقة أولاً
  onValue(msgQuery, snap => {
    if (firstLoad) {
      dom.messagesContainer.innerHTML = "";
      const msgs = snap.val() || {};
      Object.entries(msgs)
        .sort(([,a],[,b]) => (a.timestamp||0) - (b.timestamp||0))
        .forEach(([id, msg]) => renderMessage(id, msg, false));
      firstLoad = false;
      scrollToBottom(false);
    }
  }, { onlyOnce: true });

  // الاستماع للرسائل الجديدة
  onChildAdded(msgQuery, (snap) => {
    if (firstLoad) return; // تجنب التكرار
    renderMessage(snap.key, snap.val(), true);
  });
}

function renderMessage(id, msg, animate) {
  if (document.getElementById("msg-" + id)) return; // تجنب التكرار

  const isMe    = msg.uid === state.uid;
  const time    = msg.timestamp
    ? new Date(msg.timestamp).toLocaleTimeString("ar-EG", { hour:"2-digit", minute:"2-digit" })
    : "";
  const avatar  = msg.avatar || textAvatar(msg.username, msg.color || "#6366f1");

  const div = document.createElement("div");
  div.id        = "msg-" + id;
  div.className = `message ${isMe ? "message-mine" : "message-other"}${animate ? " message-new" : ""}`;

  div.innerHTML = `
    ${!isMe ? `<img src="${avatar}" alt="${msg.username}" class="msg-avatar">` : ""}
    <div class="message-body">
      ${!isMe ? `<span class="msg-username">${msg.username}</span>` : ""}
      <div class="msg-bubble">
        <p class="msg-text">${escapeHtml(msg.text)}</p>
        <span class="msg-time">${time}</span>
      </div>
    </div>
    ${isMe ? `<img src="${avatar}" alt="${msg.username}" class="msg-avatar">` : ""}
  `;

  dom.messagesContainer.appendChild(div);
  scrollToBottom(animate);
}

function escapeHtml(str) {
  return str
    .replace(/&/g,"&amp;")
    .replace(/</g,"&lt;")
    .replace(/>/g,"&gt;")
    .replace(/"/g,"&quot;")
    .replace(/\n/g,"<br>");
}

function scrollToBottom(smooth = true) {
  dom.messagesContainer.scrollTo({
    top: dom.messagesContainer.scrollHeight,
    behavior: smooth ? "smooth" : "auto"
  });
}

// ── إرسال رسالة ─────────────────────────────────────────────
async function sendMessage() {
  const text = dom.messageInput.value.trim();
  if (!text || !state.connected || !state.uid) return;

  const maxLen = 500;
  if (text.length > maxLen) {
    showToast(`الرسالة طويلة جداً (الحد الأقصى ${maxLen} حرف)`, "error");
    return;
  }

  dom.sendBtn.disabled     = true;
  dom.messageInput.disabled = true;

  try {
    await push(ref(db, "messages"), {
      text,
      uid:       state.uid,
      username:  state.username,
      avatar:    state.avatar,
      color:     state.color,
      timestamp: serverTimestamp(),
    });
    dom.messageInput.value = "";
    dom.charCount.textContent = "0 / 500";
    clearTyping();
  } catch (err) {
    console.error("Send error:", err);
    showToast("فشل إرسال الرسالة، تحقق من اتصالك", "error");
  } finally {
    dom.sendBtn.disabled      = false;
    dom.messageInput.disabled = false;
    dom.messageInput.focus();
  }
}

// ── مؤشر الكتابة ────────────────────────────────────────────
function setTyping(isTyping) {
  if (!state.uid) return;
  const typingRef = ref(db, `typing/${state.uid}`);
  if (isTyping) {
    set(typingRef, { username: state.username, ts: serverTimestamp() });
    onDisconnect(typingRef).remove();
  } else {
    remove(typingRef);
  }
}

function clearTyping() {
  clearTimeout(state.typingTimer);
  setTyping(false);
}

function listenTyping() {
  onValue(ref(db, "typing"), snap => {
    const typings = snap.val() || {};
    const others  = Object.entries(typings)
      .filter(([uid]) => uid !== state.uid)
      .map(([, v]) => v.username);

    if (others.length === 0) {
      dom.typingIndicator.hidden = true;
    } else {
      dom.typingIndicator.hidden = false;
      dom.typingText.textContent =
        others.length === 1
          ? `${others[0]} يكتب الآن...`
          : `${others.join(" و")} يكتبون الآن...`;
      scrollToBottom(false);
    }
  });
}

// ── حالة الاتصال ────────────────────────────────────────────
function listenConnection() {
  onValue(ref(db, ".info/connected"), snap => {
    state.connected = !!snap.val();
    dom.connectionDot.className   = "status-dot " + (state.connected ? "connected" : "disconnected");
    dom.connectionLabel.textContent = state.connected ? "متصل" : "غير متصل";
    dom.sendBtn.disabled            = !state.connected;
    dom.messageInput.disabled       = !state.connected;
  });
}

// ── رفع الصورة الشخصية ──────────────────────────────────────
dom.myAvatar.addEventListener("click", () => dom.avatarUpload.click());

dom.avatarUpload.addEventListener("change", async e => {
  const file = e.target.files[0];
  if (!file) return;

  if (!file.type.startsWith("image/")) {
    showToast("الملف ليس صورة", "error");
    return;
  }
  if (file.size > 2 * 1024 * 1024) {
    showToast("الصورة كبيرة جداً (الحد 2 ميغابايت)", "error");
    return;
  }

  const reader = new FileReader();
  reader.onload = async ev => {
    const dataUrl = ev.target.result;

    // ضغط الصورة
    const compressed = await compressImage(dataUrl, 150);
    state.avatar        = compressed;
    dom.myAvatarImg.src = compressed;

    try {
      await set(ref(db, `users/${state.uid}/avatar`), compressed);
      showToast("تم تحديث الصورة الشخصية", "success");
    } catch (err) {
      showToast("فشل حفظ الصورة", "error");
    }
  };
  reader.readAsDataURL(file);
  e.target.value = "";
});

async function compressImage(dataUrl, size) {
  return new Promise(resolve => {
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = size;
      const ctx = canvas.getContext("2d");
      const min = Math.min(img.width, img.height);
      const sx  = (img.width  - min) / 2;
      const sy  = (img.height - min) / 2;
      ctx.drawImage(img, sx, sy, min, min, 0, 0, size, size);
      resolve(canvas.toDataURL("image/jpeg", 0.8));
    };
    img.src = dataUrl;
  });
}

// ── تغيير اسم المستخدم ──────────────────────────────────────
dom.editUsernameBtn.addEventListener("click", () => {
  dom.usernameInput.value = state.username;
  dom.usernameModal.classList.remove("hidden");
  dom.usernameInput.focus();
});
dom.cancelUsernameBtn.addEventListener("click", () => dom.usernameModal.classList.add("hidden"));
dom.usernameModal.addEventListener("click", e => {
  if (e.target === dom.usernameModal) dom.usernameModal.classList.add("hidden");
});

dom.saveUsernameBtn.addEventListener("click", saveUsername);
dom.usernameInput.addEventListener("keydown", e => {
  if (e.key === "Enter") saveUsername();
  if (e.key === "Escape") dom.usernameModal.classList.add("hidden");
});

async function saveUsername() {
  const name = dom.usernameInput.value.trim();
  if (!name) { showToast("الاسم لا يمكن أن يكون فارغاً", "error"); return; }
  if (name.length > 20) { showToast("الاسم طويل جداً (20 حرف كحد أقصى)", "error"); return; }

  try {
    const newAvatar = textAvatar(name, state.color);
    await set(ref(db, `users/${state.uid}`), {
      username: name,
      avatar:   state.avatar.startsWith("data:image/svg") ? newAvatar : state.avatar,
      color:    state.color,
      online:   true,
    });
    state.username = name;
    if (state.avatar.startsWith("data:image/svg")) state.avatar = newAvatar;
    updateMyProfile();
    dom.usernameModal.classList.add("hidden");
    showToast("تم تغيير الاسم", "success");
  } catch (err) {
    showToast("فشل حفظ الاسم", "error");
  }
}

// ── الشريط الجانبي (موبايل) ─────────────────────────────────
dom.sidebarToggle.addEventListener("click", () => {
  dom.sidebar.classList.toggle("open");
});
document.addEventListener("click", e => {
  if (window.innerWidth < 768 &&
      !dom.sidebar.contains(e.target) &&
      !dom.sidebarToggle.contains(e.target)) {
    dom.sidebar.classList.remove("open");
  }
});

// ── إرسال بالضغط على Enter ──────────────────────────────────
dom.messageInput.addEventListener("keydown", e => {
  if (e.key === "Enter" && !e.shiftKey) {
    e.preventDefault();
    sendMessage();
  }
});

dom.messageInput.addEventListener("input", () => {
  const len = dom.messageInput.value.length;
  dom.charCount.textContent = `${len} / 500`;

  // مؤشر الكتابة
  if (len > 0) {
    setTyping(true);
    clearTimeout(state.typingTimer);
    state.typingTimer = setTimeout(clearTyping, 3000);
  } else {
    clearTyping();
  }
});

dom.sendBtn.addEventListener("click", sendMessage);

// ── توست الإشعارات ──────────────────────────────────────────
function showToast(msg, type = "info") {
  const toast = document.createElement("div");
  toast.className = `toast toast-${type}`;
  toast.textContent = msg;
  document.getElementById("toast-container").appendChild(toast);
  setTimeout(() => toast.classList.add("show"), 10);
  setTimeout(() => {
    toast.classList.remove("show");
    setTimeout(() => toast.remove(), 300);
  }, 3500);
}

// ── نقطة الدخول الرئيسية ────────────────────────────────────
function showLoading(msg) {
  dom.loadingMsg.textContent = msg;
}

async function bootstrap() {
  showLoading("جارٍ الاتصال بـ Firebase...");

  onAuthStateChanged(auth, async user => {
    if (user) {
      state.uid = user.uid;
      showLoading("جارٍ تحميل بياناتك...");

      try {
        await initUser(user.uid);
        listenConnection();
        listenMessages();
        listenTyping();
        listenUsers();

        dom.loadingScreen.classList.add("hidden");
        dom.chatApp.classList.remove("hidden");
        dom.messageInput.focus();
      } catch (err) {
        console.error("Init error:", err);
        dom.loadingMsg.textContent = "حدث خطأ أثناء التهيئة: " + err.message;
      }
    } else {
      showLoading("جارٍ تسجيل الدخول تلقائياً...");
      try {
        await signInAnonymously(auth);
      } catch (err) {
        console.error("Auth error:", err);
        dom.loadingMsg.textContent = "فشل تسجيل الدخول: " + err.message;
      }
    }
  });
}

bootstrap();
