import React, { useState, useEffect, useCallback } from "react";
import { User, LogOut, Plus, Trash2, ShieldCheck, Briefcase, ShoppingBag, Check, X, Loader2 } from "lucide-react";

const CATEGORIES = ["برمجة وتطوير", "تصميم جرافيك", "كتابة وترجمة", "فيديو ومونتاج", "تسويق"];
const ADMIN_EMAIL = "admin@zoolwork.com";
const ADMIN_PASSWORD = "admin123";

function safeGet(key) {
  try {
    const item = localStorage.getItem(key);
    return Promise.resolve(item ? JSON.parse(item) : null);
  } catch (e) {
    return Promise.resolve(null);
  }
}
function safeSet(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return Promise.resolve(true);
  } catch (e) {
    return Promise.resolve(null);
  }
}
function safeDelete(key) {
  try {
    localStorage.removeItem(key);
    return Promise.resolve(true);
  } catch (e) {
    return Promise.resolve(null);
  }
}
function safeList(prefix) {
  try {
    return Promise.resolve(Object.keys(localStorage).filter((k) => k.startsWith(prefix)));
  } catch (e) {
    return Promise.resolve([]);
  }
}
async function logActivity(email, action, details) {
  const id = `activity:act_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  await safeSet(id, { email, action, details, timestamp: Date.now() });
}

export default function ZoolWork() {
  const [view, setView] = useState("home");
  const [loading, setLoading] = useState(true);
  const [currentUser, setCurrentUser] = useState(null);
  const [users, setUsers] = useState([]);
  const [gigs, setGigs] = useState([]);
  const [orders, setOrders] = useState([]);
  const [activity, setActivity] = useState([]);
  const [notice, setNotice] = useState("");

  const refreshAll = useCallback(async () => {
    setLoading(true);
    const userKeys = await safeList("users:", true);
    const gigKeys = await safeList("gigs:", true);
    const orderKeys = await safeList("orders:", true);
    const activityKeys = await safeList("activity:", true);
    const u = (await Promise.all(userKeys.map((k) => safeGet(k, true)))).filter(Boolean);
    const g = (await Promise.all(gigKeys.map((k) => safeGet(k, true)))).filter(Boolean);
    const o = (await Promise.all(orderKeys.map((k) => safeGet(k, true)))).filter(Boolean);
    const a = (await Promise.all(activityKeys.map((k) => safeGet(k, true)))).filter(Boolean);
    setUsers(u);
    setGigs(g.sort((a, b) => b.createdAt - a.createdAt));
    setOrders(o.sort((a, b) => b.createdAt - a.createdAt));
    setActivity(a.sort((x, y) => y.timestamp - x.timestamp));
    setLoading(false);
  }, []);

  useEffect(() => {
    refreshAll();
  }, [refreshAll]);

  function flash(msg) {
    setNotice(msg);
    setTimeout(() => setNotice(""), 3000);
  }

  async function handleSignup({ name, email, password, role }) {
    const existing = await safeGet(`users:${email}`, true);
    if (existing) {
      flash("الإيميل ده مسجل قبل كده");
      return false;
    }
    const user = { name, email, password, role, joinedAt: Date.now() };
    await safeSet(`users:${email}`, user, true);
    setUsers((prev) => [...prev, user]);
    setCurrentUser(user);
    setView(role === "seller" ? "sellerDashboard" : "buyerDashboard");
    flash("تم إنشاء الحساب بنجاح");
    logActivity(email, "إنشاء حساب", role === "seller" ? "سجّل كبائع" : "سجّل كمشتري");
    refreshAll();
    return true;
  }

  async function handleLogin({ email, password }) {
    if (email === ADMIN_EMAIL && password === ADMIN_PASSWORD) {
      setCurrentUser({ name: "أدمن", email, role: "admin" });
      setView("adminDashboard");
      return true;
    }
    const user = await safeGet(`users:${email}`, true);
    if (!user || user.password !== password) {
      flash("الإيميل أو الباسورد غلط");
      return false;
    }
    setCurrentUser(user);
    setView(user.role === "seller" ? "sellerDashboard" : "buyerDashboard");
    logActivity(email, "تسجيل دخول", "");
    refreshAll();
    return true;
  }

  function handleLogout() {
    setCurrentUser(null);
    setView("home");
  }

  async function createGig({ title, description, price, category }) {
    const id = `gigs:gig_${Date.now()}`;
    const gig = {
      id,
      sellerEmail: currentUser.email,
      sellerName: currentUser.name,
      title,
      description,
      price,
      category,
      status: "active",
      createdAt: Date.now(),
    };
    await safeSet(id, gig, true);
    setGigs((prev) => [gig, ...prev]);
    flash("تم نشر الخدمة");
  }

  async function deleteGig(id) {
    await safeDelete(id, true);
    setGigs((prev) => prev.filter((g) => g.id !== id));
  }

  async function createOrder(gig) {
    if (!currentUser) {
      setView("login");
      return;
    }
    const id = `orders:order_${Date.now()}`;
    const order = {
      id,
      gigId: gig.id,
      gigTitle: gig.title,
      price: gig.price,
      buyerEmail: currentUser.email,
      buyerName: currentUser.name,
      sellerEmail: gig.sellerEmail,
      status: "pending",
      createdAt: Date.now(),
    };
    await safeSet(id, order, true);
    setOrders((prev) => [order, ...prev]);
    flash("تم إرسال الطلب للبائع");
    logActivity(currentUser.email, "طلب خدمة", gig.title);
    refreshAll();
  }

  async function updateOrderStatus(order, status) {
    const updated = { ...order, status };
    await safeSet(order.id, updated, true);
    setOrders((prev) => prev.map((o) => (o.id === order.id ? updated : o)));
    logActivity(order.sellerEmail, status === "accepted" ? "قبول طلب" : "رفض طلب", order.gigTitle);
    refreshAll();
  }

  async function deleteUser(email) {
    await safeDelete(`users:${email}`, true);
    setUsers((prev) => prev.filter((u) => u.email !== email));
  }

  return (
    <div style={styles.app}>
      <GlobalStyle />
      <Nav currentUser={currentUser} setView={setView} onLogout={handleLogout} />
      <div style={styles.flagStripe}>
        <div style={{ flex: 1, background: "#D21F3C" }} />
        <div style={{ flex: 1, background: "#F3EFE6" }} />
        <div style={{ flex: 1, background: "#171B2E" }} />
      </div>
      {notice && <div style={styles.toast}>{notice}</div>}
      {loading ? (
        <div style={styles.loadingBox}>
          <Loader2 className="spin" size={28} color="#E8A33D" />
          <span style={{ marginRight: 10, color: "#8B90A8" }}>تحميل البيانات...</span>
        </div>
      ) : (
        <>
          {view === "home" && <Home gigs={gigs} setView={setView} createOrder={createOrder} currentUser={currentUser} />}
          {view === "login" && <AuthForm mode="login" onSubmit={handleLogin} setView={setView} />}
          {view === "signup" && <AuthForm mode="signup" onSubmit={handleSignup} setView={setView} />}
          {view === "buyerDashboard" && currentUser && (
            <BuyerDashboard currentUser={currentUser} orders={orders.filter((o) => o.buyerEmail === currentUser.email)} gigs={gigs} setView={setView} createOrder={createOrder} />
          )}
          {view === "sellerDashboard" && currentUser && (
            <SellerDashboard
              currentUser={currentUser}
              gigs={gigs.filter((g) => g.sellerEmail === currentUser.email)}
              orders={orders.filter((o) => o.sellerEmail === currentUser.email)}
              createGig={createGig}
              deleteGig={deleteGig}
              updateOrderStatus={updateOrderStatus}
            />
          )}
          {view === "adminDashboard" && currentUser?.role === "admin" && (
            <AdminDashboard users={users} gigs={gigs} orders={orders} activity={activity} deleteGig={deleteGig} deleteUser={deleteUser} />
          )}
        </>
      )}
      <footer style={styles.footer}>© 2026 ZOOL WORK — سوق الزولات الشغالين — بيانات تجريبية متخزنة في نظام الأرتيفاكت</footer>
    </div>
  );
}

/* ============ NAV ============ */
function Nav({ currentUser, setView, onLogout }) {
  return (
    <nav style={styles.nav}>
      <div style={styles.brand} onClick={() => setView("home")}>Zool <span style={{ color: "#E8A33D" }}>Work</span></div>
      <div style={styles.navLinks}>
        {!currentUser && (
          <>
            <button style={styles.linkBtn} onClick={() => setView("login")}>دخول</button>
            <button style={styles.ctaSmall} onClick={() => setView("signup")}>سوّي حساب</button>
          </>
        )}
        {currentUser && currentUser.role !== "admin" && (
          <>
            <button style={styles.linkBtn} onClick={() => setView(currentUser.role === "seller" ? "sellerDashboard" : "buyerDashboard")}>
              <User size={15} style={{ marginLeft: 5 }} />لوحتي
            </button>
            <button style={styles.linkBtn} onClick={onLogout}><LogOut size={15} style={{ marginLeft: 5 }} />أطلع</button>
          </>
        )}
        {currentUser?.role === "admin" && (
          <button style={styles.linkBtn} onClick={onLogout}><LogOut size={15} style={{ marginLeft: 5 }} />أطلع من الأدمن</button>
        )}
      </div>
    </nav>
  );
}

/* ============ HOME ============ */
function Home({ gigs, setView, createOrder, currentUser }) {
  return (
    <>
      <section style={styles.hero}>
        <div className="tag" style={{ color: "#3E7C7C" }}>ZOOL WORK / سوق الشغلانات</div>
        <h1 style={styles.h1}>شغلك الحر، <em style={{ fontStyle: "normal", color: "#E8A33D" }}>في مكان واحد يا زول</em>.</h1>
        <p style={styles.heroP}>منصة تربط أصحاب الشغل بزولات محترفين في البرمجة، التصميم، الكتابة، والفيديو — بسهولة وأمان من غير لف ودوران.</p>
        <div style={{ display: "flex", gap: 12, marginTop: "2rem" }}>
          <button style={styles.cta} onClick={() => setView("signup")}>ابدا حالا</button>
          <button style={styles.ctaGhost} onClick={() => document.getElementById("gigs-grid")?.scrollIntoView({ behavior: "smooth" })}>شوف الشغلانات</button>
        </div>
      </section>

      <section style={{ padding: "2rem 6vw 6rem" }} id="gigs-grid">
        <h2 style={styles.sectionTitle}>الشغلانات المتاحة</h2>
        {gigs.length === 0 ? (
          <p style={{ color: "#8B90A8" }}>لسع ما في شغلانات منشورة. سوّي حساب "شغّال" وابدا انشر أول شغلانة.</p>
        ) : (
          <div style={styles.grid}>
            {gigs.map((g) => (
              <div key={g.id} style={styles.gigCard}>
                <span style={styles.gigCat}>{g.category}</span>
                <h3 style={styles.gigTitle}>{g.title}</h3>
                <p style={styles.gigDesc}>{g.description}</p>
                <div style={styles.gigFooter}>
                  <span style={{ color: "#5b5a52", fontSize: ".85rem" }}>شغل {g.sellerName}</span>
                  <span style={styles.price}>{g.price} ج.س</span>
                </div>
                <button
                  style={styles.orderBtn}
                  onClick={() => (currentUser ? createOrder(g) : setView("login"))}
                  disabled={currentUser?.email === g.sellerEmail}
                >
                  {currentUser?.email === g.sellerEmail ? "شغلانتك" : "اطلب الشغلانة"}
                </button>
              </div>
            ))}
          </div>
        )}
      </section>
    </>
  );
}

/* ============ AUTH ============ */
function AuthForm({ mode, onSubmit, setView }) {
  const [form, setForm] = useState({ name: "", email: "", password: "", role: "buyer" });
  const [busy, setBusy] = useState(false);

  async function handle(e) {
    e.preventDefault();
    setBusy(true);
    await onSubmit(form);
    setBusy(false);
  }

  return (
    <section style={styles.authWrap}>
      <form style={styles.authCard} onSubmit={handle}>
        <h2 style={{ ...styles.sectionTitle, marginBottom: "1.5rem" }}>{mode === "login" ? "دخول" : "سوّي حساب جديد"}</h2>
        {mode === "signup" && (
          <input style={styles.input} placeholder="الاسم" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
        )}
        <input style={styles.input} type="email" placeholder="الإيميل" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
        <input style={styles.input} type="password" placeholder="الرقم السري" required value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
        {mode === "signup" && (
          <div style={{ display: "flex", gap: 10, margin: "1rem 0" }}>
            <button type="button" onClick={() => setForm({ ...form, role: "buyer" })} style={form.role === "buyer" ? styles.roleActive : styles.roleBtn}>زبون (عايز أطلب شغلانة)</button>
            <button type="button" onClick={() => setForm({ ...form, role: "seller" })} style={form.role === "seller" ? styles.roleActive : styles.roleBtn}>شغّال (عايز أقدم شغلانة)</button>
          </div>
        )}
        <button style={styles.cta} type="submit" disabled={busy}>{busy ? "..." : mode === "login" ? "دخول" : "سوّي الحساب"}</button>
        <p style={{ marginTop: "1rem", color: "#8B90A8", fontSize: ".85rem" }}>
          {mode === "login" ? (
            <>ما عندك حساب؟ <span style={styles.linkText} onClick={() => setView("signup")}>سوّي واحد حالا</span></>
          ) : (
            <>عندك حساب؟ <span style={styles.linkText} onClick={() => setView("login")}>ادخل</span></>
          )}
        </p>
      </form>
    </section>
  );
}

/* ============ BUYER DASHBOARD ============ */
function BuyerDashboard({ currentUser, orders, setView }) {
  return (
    <section style={styles.dash}>
      <div style={styles.dashHead}>
        <ShoppingBag size={22} color="#E8A33D" />
        <h2 style={styles.sectionTitle}>أهلين، {currentUser.name}</h2>
      </div>
      <h3 style={styles.subhead}>طلباتي</h3>
      {orders.length === 0 ? (
        <p style={{ color: "#8B90A8" }}>لسع ما طلبت أي شغلانة. <span style={styles.linkText} onClick={() => setView("home")}>شوف الشغلانات</span></p>
      ) : (
        <div style={styles.table}>
          {orders.map((o) => (
            <div key={o.id} style={styles.tableRow}>
              <span>{o.gigTitle}</span>
              <span>{o.price} ج.س</span>
              <StatusBadge status={o.status} />
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

/* ============ SELLER DASHBOARD ============ */
function SellerDashboard({ currentUser, gigs, orders, createGig, deleteGig, updateOrderStatus }) {
  const [form, setForm] = useState({ title: "", description: "", price: "", category: CATEGORIES[0] });

  async function handleCreate(e) {
    e.preventDefault();
    if (!form.title || !form.price) return;
    await createGig({ ...form, price: Number(form.price) });
    setForm({ title: "", description: "", price: "", category: CATEGORIES[0] });
  }

  return (
    <section style={styles.dash}>
      <div style={styles.dashHead}>
        <Briefcase size={22} color="#E8A33D" />
        <h2 style={styles.sectionTitle}>أهلين، {currentUser.name}</h2>
      </div>

      <h3 style={styles.subhead}>انشر شغلانة جديدة</h3>
      <form style={styles.gigForm} onSubmit={handleCreate}>
        <input style={styles.input} placeholder="عنوان الشغلانة" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} required />
        <textarea style={{ ...styles.input, minHeight: 80 }} placeholder="وصف الشغلانة" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
        <div style={{ display: "flex", gap: 10 }}>
          <input style={styles.input} type="number" placeholder="السعر (جنيه سوداني)" value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} required />
          <select style={styles.input} value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
            {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        </div>
        <button style={styles.cta} type="submit"><Plus size={16} style={{ marginLeft: 6 }} />انشر الشغلانة</button>
      </form>

      <h3 style={styles.subhead}>شغلاناتي ({gigs.length})</h3>
      <div style={styles.grid}>
        {gigs.map((g) => (
          <div key={g.id} style={styles.gigCard}>
            <span style={styles.gigCat}>{g.category}</span>
            <h3 style={styles.gigTitle}>{g.title}</h3>
            <p style={styles.gigDesc}>{g.description}</p>
            <div style={styles.gigFooter}>
              <span style={styles.price}>{g.price} ج.س</span>
              <button style={styles.deleteBtn} onClick={() => deleteGig(g.id)}><Trash2 size={15} /></button>
            </div>
          </div>
        ))}
      </div>

      <h3 style={styles.subhead}>الطلبات الجاية ({orders.length})</h3>
      <div style={styles.table}>
        {orders.map((o) => (
          <div key={o.id} style={styles.tableRow}>
            <span>{o.gigTitle}</span>
            <span>{o.buyerName}</span>
            <StatusBadge status={o.status} />
            {o.status === "pending" && (
              <div style={{ display: "flex", gap: 6 }}>
                <button style={styles.iconBtnGreen} onClick={() => updateOrderStatus(o, "accepted")}><Check size={14} /></button>
                <button style={styles.iconBtnRed} onClick={() => updateOrderStatus(o, "rejected")}><X size={14} /></button>
              </div>
            )}
          </div>
        ))}
      </div>
    </section>
  );
}

/* ============ ADMIN DASHBOARD ============ */
function AdminDashboard({ users, gigs, orders, activity, deleteGig, deleteUser }) {
  const [selectedEmail, setSelectedEmail] = useState("all");
  const filteredActivity = selectedEmail === "all" ? activity : activity.filter((a) => a.email === selectedEmail);

  return (
    <section style={styles.dash}>
      <div style={styles.dashHead}>
        <ShieldCheck size={22} color="#E8A33D" />
        <h2 style={styles.sectionTitle}>لوحة الأدمن</h2>
      </div>

      <div style={styles.statsRow}>
        <div style={styles.statCard}><span style={styles.statNum}>{users.length}</span><span>زول</span></div>
        <div style={styles.statCard}><span style={styles.statNum}>{gigs.length}</span><span>شغلانة</span></div>
        <div style={styles.statCard}><span style={styles.statNum}>{orders.length}</span><span>طلب</span></div>
      </div>

      <h3 style={styles.subhead}>الزولات المسجّلين</h3>
      <div style={styles.table}>
        {users.map((u) => (
          <div key={u.email} style={styles.tableRow}>
            <span>{u.name}</span>
            <span>{u.email}</span>
            <span>{u.role === "seller" ? "شغّال" : "زبون"}</span>
            <button style={styles.linkBtn} onClick={() => setSelectedEmail(u.email)}>شوف حركاته</button>
            <button style={styles.deleteBtn} onClick={() => deleteUser(u.email)}><Trash2 size={15} /></button>
          </div>
        ))}
      </div>

      <h3 style={styles.subhead}>حركة الزولات {selectedEmail !== "all" && `— ${selectedEmail}`}</h3>
      <div style={{ marginBottom: "1rem" }}>
        <select style={{ ...styles.input, maxWidth: 260 }} value={selectedEmail} onChange={(e) => setSelectedEmail(e.target.value)}>
          <option value="all">كل الزولات</option>
          {users.map((u) => <option key={u.email} value={u.email}>{u.name} ({u.email})</option>)}
        </select>
      </div>
      {filteredActivity.length === 0 ? (
        <p style={{ color: "#8B90A8" }}>لسع ما في حركة متسجلة.</p>
      ) : (
        <div style={styles.table}>
          {filteredActivity.map((a, i) => (
            <div key={i} style={styles.tableRow}>
              <span>{a.email}</span>
              <span style={{ color: "#E8A33D" }}>{a.action}</span>
              <span style={{ color: "#8B90A8" }}>{a.details}</span>
              <span style={{ fontFamily: "'IBM Plex Mono', monospace", fontSize: ".7rem", color: "#8B90A8" }}>
                {new Date(a.timestamp).toLocaleString("ar-EG")}
              </span>
            </div>
          ))}
        </div>
      )}

      <h3 style={styles.subhead}>كل الشغلانات</h3>
      <div style={styles.table}>
        {gigs.map((g) => (
          <div key={g.id} style={styles.tableRow}>
            <span>{g.title}</span>
            <span>{g.sellerName}</span>
            <span>{g.price} ج.س</span>
            <button style={styles.deleteBtn} onClick={() => deleteGig(g.id)}><Trash2 size={15} /></button>
          </div>
        ))}
      </div>

      <h3 style={styles.subhead}>كل الطلبات</h3>
      <div style={styles.table}>
        {orders.map((o) => (
          <div key={o.id} style={styles.tableRow}>
            <span>{o.gigTitle}</span>
            <span>{o.buyerName}</span>
            <span>{o.sellerEmail}</span>
            <StatusBadge status={o.status} />
          </div>
        ))}
      </div>
    </section>
  );
}

function StatusBadge({ status }) {
  const map = {
    pending: { label: "لسع مستني الرد", color: "#E8A33D" },
    accepted: { label: "متوافق عليها", color: "#3E7C7C" },
    rejected: { label: "مرفوضة", color: "#b5453f" },
  };
  const s = map[status] || map.pending;
  return <span style={{ color: s.color, fontFamily: "IBM Plex Mono, monospace", fontSize: ".75rem" }}>{s.label}</span>;
}

function GlobalStyle() {
  return (
    <style>{`
      @import url('https://fonts.googleapis.com/css2?family=Amiri:wght@400;700&family=IBM+Plex+Sans+Arabic:wght@300;400;500;600;700&family=IBM+Plex+Mono:wght@400;500&display=swap');
      .spin { animation: spin 1s linear infinite; }
      @keyframes spin { to { transform: rotate(360deg); } }
    `}</style>
  );
}

const styles = {
  app: { background: "#171B2E", color: "#F3EFE6", minHeight: "100vh", fontFamily: "'IBM Plex Sans Arabic', sans-serif", direction: "rtl" },
  nav: { display: "flex", justifyContent: "space-between", alignItems: "center", padding: "1.2rem 6vw", position: "sticky", top: 0, background: "rgba(23,27,46,.9)", backdropFilter: "blur(8px)", zIndex: 10 },
  flagStripe: { display: "flex", height: 4, position: "sticky", top: "3.6rem", zIndex: 9 },
  brand: { fontFamily: "'Amiri', serif", fontSize: "1.3rem", cursor: "pointer" },
  navLinks: { display: "flex", gap: "1rem", alignItems: "center" },
  linkBtn: { display: "flex", alignItems: "center", background: "none", border: "none", color: "#8B90A8", cursor: "pointer", fontFamily: "'IBM Plex Sans Arabic'", fontSize: ".9rem" },
  ctaSmall: { background: "#E8A33D", color: "#171B2E", border: "none", padding: ".55rem 1.2rem", borderRadius: 3, fontWeight: 600, cursor: "pointer" },
  hero: { padding: "5rem 6vw 3rem" },
  h1: { fontFamily: "'Amiri', serif", fontSize: "clamp(2rem,5vw,3.6rem)", maxWidth: "18ch", lineHeight: 1.3 },
  heroP: { color: "#8B90A8", maxWidth: "50ch", marginTop: "1.2rem", lineHeight: 1.8 },
  cta: { background: "#E8A33D", color: "#171B2E", border: "none", padding: "1rem 2rem", borderRadius: 3, fontWeight: 600, cursor: "pointer", fontFamily: "'IBM Plex Sans Arabic'" },
  ctaGhost: { background: "transparent", color: "#F3EFE6", border: "1px solid rgba(243,239,230,.3)", padding: "1rem 2rem", borderRadius: 3, cursor: "pointer" },
  sectionTitle: { fontFamily: "'Amiri', serif", fontSize: "1.8rem" },
  subhead: { fontFamily: "'Amiri', serif", fontSize: "1.3rem", margin: "2rem 0 1rem", color: "#E8A33D" },
  grid: { display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(260px,1fr))", gap: "1.2rem" },
  gigCard: { background: "#1F2540", border: "1px solid rgba(243,239,230,.08)", borderRadius: 6, padding: "1.4rem", display: "flex", flexDirection: "column", gap: ".6rem" },
  gigCat: { fontFamily: "'IBM Plex Mono', monospace", fontSize: ".65rem", color: "#3E7C7C" },
  gigTitle: { fontSize: "1.1rem", fontWeight: 600 },
  gigDesc: { color: "#8B90A8", fontSize: ".85rem", lineHeight: 1.6, flexGrow: 1 },
  gigFooter: { display: "flex", justifyContent: "space-between", alignItems: "center" },
  price: { color: "#E8A33D", fontWeight: 600 },
  orderBtn: { background: "#3E7C7C", color: "#F3EFE6", border: "none", padding: ".6rem", borderRadius: 3, cursor: "pointer" },
  authWrap: { display: "flex", justifyContent: "center", padding: "4rem 6vw" },
  authCard: { background: "#1F2540", padding: "2.5rem", borderRadius: 8, width: "100%", maxWidth: 420, display: "flex", flexDirection: "column" },
  input: { background: "#171B2E", border: "1px solid rgba(243,239,230,.15)", color: "#F3EFE6", padding: ".8rem", borderRadius: 4, marginBottom: ".8rem", fontFamily: "'IBM Plex Sans Arabic'", width: "100%" },
  roleBtn: { flex: 1, background: "#171B2E", color: "#8B90A8", border: "1px solid rgba(243,239,230,.15)", padding: ".6rem", borderRadius: 4, cursor: "pointer", fontSize: ".8rem" },
  roleActive: { flex: 1, background: "#3E7C7C", color: "#fff", border: "1px solid #3E7C7C", padding: ".6rem", borderRadius: 4, cursor: "pointer", fontSize: ".8rem" },
  linkText: { color: "#E8A33D", cursor: "pointer" },
  dash: { padding: "3rem 6vw" },
  dashHead: { display: "flex", alignItems: "center", gap: 10, marginBottom: "1rem" },
  gigForm: { background: "#1F2540", padding: "1.5rem", borderRadius: 6, maxWidth: 500, marginBottom: "2rem" },
  table: { display: "flex", flexDirection: "column", gap: ".5rem" },
  tableRow: { display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(100px,1fr))", alignItems: "center", background: "#1F2540", padding: ".8rem 1rem", borderRadius: 4, fontSize: ".9rem" },
  deleteBtn: { background: "none", border: "none", color: "#b5453f", cursor: "pointer" },
  iconBtnGreen: { background: "#3E7C7C", border: "none", color: "#fff", padding: ".3rem .5rem", borderRadius: 3, cursor: "pointer" },
  iconBtnRed: { background: "#b5453f", border: "none", color: "#fff", padding: ".3rem .5rem", borderRadius: 3, cursor: "pointer" },
  statsRow: { display: "flex", gap: "1rem", marginBottom: "1rem" },
  statCard: { background: "#1F2540", padding: "1.2rem 1.6rem", borderRadius: 6, display: "flex", flexDirection: "column", alignItems: "center", gap: ".3rem" },
  statNum: { fontSize: "1.8rem", fontFamily: "'Amiri', serif", color: "#E8A33D" },
  toast: { position: "fixed", bottom: 20, left: "50%", transform: "translateX(-50%)", background: "#E8A33D", color: "#171B2E", padding: ".8rem 1.5rem", borderRadius: 4, zIndex: 50, fontWeight: 600 },
  loadingBox: { display: "flex", alignItems: "center", justifyContent: "center", padding: "6rem" },
  footer: { textAlign: "center", padding: "2rem", color: "#8B90A8", fontSize: ".75rem", fontFamily: "'IBM Plex Mono', monospace" },
};
