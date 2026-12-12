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

  const APPEARANCE_CACHE_KEY = "at_live_appearance_v1";
  const DEFAULT_APPEARANCE = {
    theme: "crimson",
    fontMr: "kalam",
    fontEn: "space",
    announcement: { enabled: false, tag: "notice", mr: "", en: "", linkUrl: "", duration: 8, frequency: "session" },
    sections: { about: true, projects: true, story: true, blogs: true, estimator: true }
  };

  const FONT_CATALOG = {
    mr: {
      kalam: { body: "'Kalam', 'Plus Jakarta Sans', system-ui, sans-serif", heading: "'Kalam', 'Space Grotesk', sans-serif", href: "" },
      noto: { body: "'Noto Sans Devanagari', 'Plus Jakarta Sans', system-ui, sans-serif", heading: "'Noto Sans Devanagari', sans-serif", href: "https://fonts.googleapis.com/css2?family=Noto+Sans+Devanagari:wght@400;500;600;700;800&display=swap" },
      mukta: { body: "'Mukta', 'Plus Jakarta Sans', system-ui, sans-serif", heading: "'Mukta', sans-serif", href: "https://fonts.googleapis.com/css2?family=Mukta:wght@400;500;600;700;800&display=swap" }
    },
    en: {
      space: { body: "'Plus Jakarta Sans', system-ui, -apple-system, sans-serif", heading: "'Space Grotesk', 'Plus Jakarta Sans', sans-serif", href: "" },
      inter: { body: "'Inter', system-ui, sans-serif", heading: "'Inter', system-ui, sans-serif", href: "https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&display=swap" },
      outfit: { body: "'Outfit', system-ui, sans-serif", heading: "'Outfit', system-ui, sans-serif", href: "https://fonts.googleapis.com/css2?family=Outfit:wght@400;500;600;700;800&display=swap" }
    }
  };

  function loadFontStylesheet(id, href) {
    if (!href) return;
    if (document.getElementById(id)) return;
    const link = document.createElement("link");
    link.id = id;
    link.rel = "stylesheet";
    link.href = href;
    document.head.appendChild(link);
  }

  function applyAppearance(rawAppearance, lang) {
    const ap = Object.assign({}, DEFAULT_APPEARANCE, rawAppearance || {});
    ap.announcement = Object.assign({}, DEFAULT_APPEARANCE.announcement, (rawAppearance && rawAppearance.announcement) || {});
    ap.sections = Object.assign({}, DEFAULT_APPEARANCE.sections, (rawAppearance && rawAppearance.sections) || {});

    const root = document.documentElement;
    const validThemes = ["crimson", "amber"];
    const theme = validThemes.includes(ap.theme) ? ap.theme : "crimson";
    if (theme === "crimson") root.removeAttribute("data-theme");
    else root.setAttribute("data-theme", theme);

    const mrFont = FONT_CATALOG.mr[ap.fontMr] || FONT_CATALOG.mr.kalam;
    const enFont = FONT_CATALOG.en[ap.fontEn] || FONT_CATALOG.en.space;
    loadFontStylesheet("dyn-font-mr-" + ap.fontMr, mrFont.href);
    loadFontStylesheet("dyn-font-en-" + ap.fontEn, enFont.href);

    root.style.setProperty("--font-mr-body", mrFont.body);
    root.style.setProperty("--font-mr-heading", mrFont.heading);
    root.style.setProperty("--font-en-body", enFont.body);
    root.style.setProperty("--font-en-heading", enFont.heading);

    // Centered Announcement Popup Modal (with Category Tag, Auto-Close Countdown Timer & Frequency)
    const modal = document.getElementById("announcementModal");
    const modalBadge = document.getElementById("announcementBadge");
    const modalText = document.getElementById("announcementText");
    const modalLink = document.getElementById("announcementLink");
    const timerWrap = document.getElementById("announcementTimerWrap");
    const timerBar = document.getElementById("announcementTimerBar");
    if (modal && modalText) {
      const freq = ap.announcement.frequency === "always" ? "always" : "session";
      let dismissed = false;
      if (window.__atAnnounceClosedThisView) dismissed = true;
      else if (freq === "session") {
        try { dismissed = sessionStorage.getItem("at_announce_dismissed") === "1"; } catch (e) {}
      }
      const useLang = lang === "en" ? "en" : "mr";
      const msg = (useLang === "en" ? (ap.announcement.en || ap.announcement.mr) : ap.announcement.mr) || "";
      const tagLabels = {
        notice: { mr: "महत्त्वाची सूचना", en: "Important Notice" },
        wishes: { mr: "सण / शुभेच्छा", en: "Greetings & Wishes" },
        update: { mr: "नवीन अपडेट", en: "New Update" }
      };
      const tagKey = tagLabels[ap.announcement.tag] ? ap.announcement.tag : "notice";
      if (ap.announcement.enabled && msg.trim() && !dismissed) {
        if (modalBadge) modalBadge.textContent = tagLabels[tagKey][useLang];
        modalText.textContent = msg.trim();
        const url = safeUrl(ap.announcement.linkUrl, "");
        if (modalLink) {
          if (url) {
            modalLink.href = url;
            modalLink.textContent = useLang === "en" ? "View Details →" : "सविस्तर पहा →";
            modalLink.classList.remove("hidden");
          } else {
            modalLink.classList.add("hidden");
          }
        }
        const wasHidden = modal.classList.contains("hidden");
        modal.classList.remove("hidden");
        modal.classList.add("flex");

        // Auto-close timer + smooth countdown bar (only start once per open)
        const durSec = Number(ap.announcement.duration);
        const validDur = [0, 5, 8, 12].includes(durSec) ? durSec : 8;
        if (wasHidden) {
          if (window.__atAnnounceTimer) { clearTimeout(window.__atAnnounceTimer); window.__atAnnounceTimer = null; }
          if (validDur > 0) {
            if (timerWrap && timerBar) {
              timerWrap.classList.remove("hidden");
              timerBar.style.transition = "none";
              timerBar.style.transform = "scaleX(1)";
              void timerBar.offsetWidth;
              timerBar.style.transition = `transform ${validDur}s linear`;
              timerBar.style.transform = "scaleX(0)";
            }
            window.__atAnnounceTimer = setTimeout(() => {
              modal.classList.add("hidden");
              modal.classList.remove("flex");
              window.__atAnnounceClosedThisView = true;
              if (freq === "session") {
                try { sessionStorage.setItem("at_announce_dismissed", "1"); } catch (e) {}
              }
            }, validDur * 1000);
          } else if (timerWrap) {
            timerWrap.classList.add("hidden");
          }
        }
      } else {
        modal.classList.add("hidden");
        modal.classList.remove("flex");
      }
    }

    // Section Visibility Toggles (on index.html)
    ["about", "projects", "story", "blogs"].forEach(secId => {
      const secEl = document.getElementById(secId);
      if (secEl) secEl.classList.toggle("hidden", ap.sections[secId] === false);
      document.querySelectorAll(`a[href="#${secId}"]`).forEach(a => {
        a.classList.toggle("hidden", ap.sections[secId] === false);
      });
    });
    if (ap.sections.estimator === false) {
      document.querySelectorAll('a[href="#estimator"], [data-open-estimator]').forEach(el => el.classList.add("hidden"));
    } else {
      document.querySelectorAll('a[href="#estimator"], [data-open-estimator]').forEach(el => el.classList.remove("hidden"));
    }

    writeCache(APPEARANCE_CACHE_KEY, ap);
    return ap;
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
    DEFAULT_APPEARANCE,
    applyAppearance,
    normalizeBlog,
    loadLiveSiteConfig,
    loadLiveBlogs,
    loadLiveProjects,
    uploadToCloudinary,
    readCache
  };
})();
