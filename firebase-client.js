// Shared Firebase & Cloudinary Helper for Anil Bhaurao Tormal Portfolio
(function () {
  const FIREBASE_CONFIG = {
    apiKey: "AIzaSyD6EW5eoKoaPhjsKzUhpPvutIbW8CoeWKw",
    authDomain: "my-portfolio-9e10f.firebaseapp.com",
    projectId: "my-portfolio-9e10f",
    storageBucket: "my-portfolio-9e10f.firebasestorage.app",
    messagingSenderId: "504350091937",
    appId: "1:504350091937:web:7e3695c9926fc5f6b95ee0",
    measurementId: "G-QDWWH9MBNF"
  };

  const ADMIN_EMAIL = "aniltormal2@gmail.com";
  const CACHE_KEYS = {
    site: "at_live_site_config_v1",
    blogs: "at_live_blogs_v1",
    projects: "at_live_projects_v1"
  };

  let app = null;
  let db = null;
  let auth = null;
  let dbConfigured = false;

  function initFirebase() {
    if (typeof window.firebase === "undefined") return null;
    try {
      app = window.firebase.apps && window.firebase.apps.length
        ? window.firebase.app()
        : window.firebase.initializeApp(FIREBASE_CONFIG);
      if (typeof window.firebase.firestore === "function") {
        db = window.firebase.firestore();
        if (!dbConfigured) {
          try {
            db.settings({ experimentalAutoDetectLongPolling: true, merge: true });
          } catch (e) {}
          dbConfigured = true;
        }
      }
      if (typeof window.firebase.auth === "function") {
        auth = window.firebase.auth();
      }
      return { app, db, auth };
    } catch (err) {
      console.warn("Firebase init skipped:", err);
      return null;
    }
  }

  function withTimeout(promise, ms, label) {
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        const err = new Error((label || "Firestore") + " कनेक्शनला खूप वेळ लागला (Timeout). कृपया इंटरनेट किंवा Firebase Firestore Database तयार आहे का ते तपासा.");
        err.code = "timeout";
        reject(err);
      }, ms || 15000);
      Promise.resolve(promise).then(
        (val) => { clearTimeout(timer); resolve(val); },
        (err) => { clearTimeout(timer); reject(err); }
      );
    });
  }

  function escapeHtml(str) {
    return String(str == null ? "" : str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function safeUrl(url, fallback) {
    const raw = String(url || "").trim();
    if (!raw) return fallback || "";
    if (/^(https?:\/\/|\.\/|\/)/i.test(raw)) return raw;
    return fallback || "";
  }

  function readCache(key) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : null;
    } catch (e) {
      return null;
    }
  }

  function writeCache(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch (e) {}
  }

  function normalizeBlog(docId, data) {
    const d = data || {};
    const titleMr = (d.title && d.title.mr) || d.titleMr || "";
    const titleEn = (d.title && d.title.en) || d.titleEn || titleMr;
    const tagMr = (d.tag && d.tag.mr) || d.tagMr || "लेख";
    const tagEn = (d.tag && d.tag.en) || d.tagEn || tagMr;
    const dateMr = (d.date && d.date.mr) || d.dateMr || d.publishedAt || "";
    const dateEn = (d.date && d.date.en) || d.dateEn || dateMr;
    const excerptMr = (d.excerpt && d.excerpt.mr) || d.excerptMr || "";
    const excerptEn = (d.excerpt && d.excerpt.en) || d.excerptEn || excerptMr;
    const bodyMr = Array.isArray(d.body && d.body.mr)
      ? d.body.mr
      : String(d.bodyMr || "").split(/\n\s*\n/).map(s => s.trim()).filter(Boolean);
    const bodyEn = Array.isArray(d.body && d.body.en) && d.body.en.length
      ? d.body.en
      : (d.bodyEn ? String(d.bodyEn).split(/\n\s*\n/).map(s => s.trim()).filter(Boolean) : bodyMr);

    return {
      id: docId || d.id || ("blog-" + Date.now()),
      publishedAt: d.publishedAt || "2026-12-01",
      coverUrl: d.coverUrl || "",
      tag: { mr: tagMr, en: tagEn },
      date: { mr: dateMr, en: dateEn },
      title: { mr: titleMr, en: titleEn },
      excerpt: { mr: excerptMr, en: excerptEn },
      body: { mr: bodyMr, en: bodyEn }
    };
  }

  async function loadLiveSiteConfig() {
    initFirebase();
    if (!db) return readCache(CACHE_KEYS.site);
    try {
      const snap = await withTimeout(db.collection("site_config").doc("main").get(), 10000, "Site Config");
      if (snap.exists) {
        const data = snap.data();
        writeCache(CACHE_KEYS.site, data);
        return data;
      }
    } catch (e) {}
    return readCache(CACHE_KEYS.site);
  }

  async function loadLiveBlogs() {
    initFirebase();
    if (!db) return readCache(CACHE_KEYS.blogs);
    try {
      const snap = await withTimeout(db.collection("blogs").get(), 10000, "Blogs");
      if (!snap.empty) {
        const list = snap.docs
          .map(doc => normalizeBlog(doc.id, doc.data()))
          .sort((a, b) => new Date(b.publishedAt || "2026-01-01") - new Date(a.publishedAt || "2026-01-01"));
        writeCache(CACHE_KEYS.blogs, list);
        return list;
      }
    } catch (e) {}
    return readCache(CACHE_KEYS.blogs);
  }

  async function loadLiveProjects() {
    initFirebase();
    if (!db) return readCache(CACHE_KEYS.projects);
    try {
      const snap = await withTimeout(db.collection("projects").get(), 10000, "Projects");
      if (!snap.empty) {
        const list = snap.docs
          .map(doc => ({ id: doc.id, ...doc.data() }))
          .sort((a, b) => (b.order || 0) - (a.order || 0));
        writeCache(CACHE_KEYS.projects, list);
        return list;
      }
    } catch (e) {}
    return readCache(CACHE_KEYS.projects);
  }

  async function uploadToCloudinary(file, cloudName, uploadPreset) {
    if (!cloudName || !uploadPreset) {
      throw new Error("Cloudinary Cloud Name आणि Upload Preset आधी सेव्ह करा.");
    }
    const formData = new FormData();
    formData.append("file", file);
    formData.append("upload_preset", uploadPreset);
    const res = await fetch(`https://api.cloudinary.com/v1_1/${encodeURIComponent(cloudName)}/image/upload`, {
      method: "POST",
      body: formData
    });
    const data = await res.json();
    if (!res.ok || !data.secure_url) {
      throw new Error((data && data.error && data.error.message) || "Cloudinary अपलोड अयशस्वी झाले.");
    }
    return data.secure_url;
  }

  window.PORTFOLIO_FIREBASE = {
    config: FIREBASE_CONFIG,
    ADMIN_EMAIL,
    init: initFirebase,
    getDb: () => { initFirebase(); return db; },
    getAuth: () => { initFirebase(); return auth; },
    withTimeout,
    escapeHtml,
    safeUrl,
    normalizeBlog,
    loadLiveSiteConfig,
    loadLiveBlogs,
    loadLiveProjects,
    uploadToCloudinary,
    readCache
  };
})();
