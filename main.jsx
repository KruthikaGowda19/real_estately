import React, { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import "./styles.css";

const icons = {
  dashboard: <svg viewBox="0 0 24 24"><path d="M3 13h8V3H3v10Zm0 8h8v-6H3v6Zm10 0h8V11h-8v10Zm0-18v6h8V3h-8Z"/></svg>,
  properties: <svg viewBox="0 0 24 24"><path d="M3 11.2 12 4l9 7.2V21h-6v-6H9v6H3V11.2Z"/></svg>,
  clients: <svg viewBox="0 0 24 24"><path d="M16 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM8 13a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm8 0c-2.7 0-8 1.35-8 4v3h16v-3c0-2.65-5.3-4-8-4Z"/></svg>,
  appointments: <svg viewBox="0 0 24 24"><path d="M7 2v3m10-3v3M3 9h18M5 4h14a2 2 0 0 1 2 2v13H3V6a2 2 0 0 1 2-2Z"/></svg>,
  messages: <svg viewBox="0 0 24 24"><path d="M21 15a3 3 0 0 1-3 3H8l-5 3V6a3 3 0 0 1 3-3h12a3 3 0 0 1 3 3v9Z"/></svg>,
  reports: <svg viewBox="0 0 24 24"><path d="M4 20V10m5 10V4m6 16v-7m5 7V7"/></svg>,
  settings: <svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .34 1.88l.06.06-1.9 1.9-.06-.06A1.7 1.7 0 0 0 16 19.1a1.7 1.7 0 0 0-1 1.6V21h-6v-.3A1.7 1.7 0 0 0 8 19.1a1.7 1.7 0 0 0-1.88.34l-.06.06-1.9-1.9.06-.06A1.7 1.7 0 0 0 4.6 15a1.7 1.7 0 0 0-1.6-1H3v-4h.3A1.7 1.7 0 0 0 4.6 9a1.7 1.7 0 0 0-.34-1.88l-.06-.06 1.9-1.9.06.06A1.7 1.7 0 0 0 8 4.9a1.7 1.7 0 0 0 1-1.6V3h6v.3A1.7 1.7 0 0 0 16 4.9a1.7 1.7 0 0 0 1.88-.34l.06-.06 1.9 1.9-.06.06A1.7 1.7 0 0 0 19.4 9a1.7 1.7 0 0 0 1.6 1h.3v4h-.3A1.7 1.7 0 0 0 19.4 15Z"/></svg>,
  search: <svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/></svg>,
  bell: <svg viewBox="0 0 24 24"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9Zm-8 12h4"/></svg>
};

const formatPrice = (price, currency = "USD") => new Intl.NumberFormat(currency === "INR" ? "en-IN" : "en-US", { style: "currency", currency, maximumFractionDigits: 0 }).format(price);
const formatPhone = phone => phone?.length === 10 ? `+91 ${phone.slice(0, 5)} ${phone.slice(5)}` : phone;
const phoneLink = phone => {
  const raw = String(phone || "").trim();
  const digits = raw.replace(/\D/g, "");
  const number = raw.startsWith("+") ? `+${digits}` : digits.length === 10 ? `+91${digits}` : `+${digits}`;
  return `tel:${number}`;
};
const whatsAppLink = (phone, message) => {
  const digits = String(phone || "").replace(/\D/g, "");
  const number = digits.length === 10 ? `91${digits}` : digits;
  return `https://wa.me/${number}?text=${encodeURIComponent(message)}`;
};

function App() {
  const [session, setSession] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem("estately-session"));
      return saved?.token ? saved : null;
    } catch { return null; }
  });
  const [properties, setProperties] = useState([]);
  const [registeredUsers, setRegisteredUsers] = useState([]);
  const [enquiries, setEnquiries] = useState([]);
  const [clients, setClients] = useState([]);
  const [appointments, setAppointments] = useState([]);
  const [section, setSection] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem("estately-session"));
      return saved?.role === "admin" ? "dashboard" : "properties";
    } catch { return "properties"; }
  });
  const [filter, setFilter] = useState("All");
  const [sort, setSort] = useState("newest");
  const [search, setSearch] = useState("");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [appointmentDialogOpen, setAppointmentDialogOpen] = useState(false);
  const [enquiryProperty, setEnquiryProperty] = useState(null);
  const [toast, setToast] = useState("");
  const [mobileOpen, setMobileOpen] = useState(false);

  const loadProperties = async () => {
    if (!session) return;
    const params = new URLSearchParams({ status: filter, sort, search });
    const response = await fetch(`/api/properties?${params}`, {
      headers: { Authorization: `Bearer ${session.token}` }
    });
    if (response.ok) setProperties(await response.json());
  };

  useEffect(() => { loadProperties(); }, [filter, sort]);

  const loadUsers = async () => {
    if (session?.role !== "admin") return;
    const response = await fetch("/api/users", {
      headers: { Authorization: `Bearer ${session.token}` }
    });
    if (response.ok) setRegisteredUsers(await response.json());
  };

  const loadEnquiries = async () => {
    if (session?.role !== "admin") return;
    const response = await fetch("/api/enquiries", {
      headers: { Authorization: `Bearer ${session.token}` }
    });
    if (response.ok) setEnquiries(await response.json());
  };

  const loadClients = async () => {
    if (session?.role !== "admin") return;
    const response = await fetch("/api/clients", {
      headers: { Authorization: `Bearer ${session.token}` }
    });
    if (response.ok) setClients(await response.json());
    else flash("Unable to load clients.");
  };

  const loadAppointments = async () => {
    if (session?.role !== "admin") return;
    const response = await fetch("/api/appointments", {
      headers: { Authorization: `Bearer ${session.token}` }
    });
    if (response.ok) setAppointments(await response.json());
    else flash("Unable to load appointments.");
  };

  useEffect(() => {
    if (session?.role === "admin" && section === "users") loadUsers();
    if (session?.role === "admin" && section === "enquiries") loadEnquiries();
    if (session?.role === "admin" && section === "clients") loadClients();
    if (session?.role === "admin" && section === "appointments") {
      loadClients();
      loadAppointments();
      loadProperties();
    }
  }, [session, section]);

  const flash = message => {
    setToast(message);
    window.setTimeout(() => setToast(""), 2200);
  };

  const logout = async () => {
    try {
      await fetch("/api/auth/logout", {
        method: "POST",
        headers: { Authorization: `Bearer ${session.token}` }
      });
    } catch {
      // Clear the local session even if the API is temporarily unavailable.
    } finally {
      localStorage.removeItem("estately-session");
      setSession(null);
      setSection("properties");
      setMobileOpen(false);
    }
  };

  const submitProperty = async event => {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const response = await fetch("/api/properties", {
      method: "POST",
      headers: { Authorization: `Bearer ${session.token}` },
      body: data
    });
    if (!response.ok) {
      const error = await response.json();
      return flash(error.error || "Unable to add property");
    }
    setDialogOpen(false);
    form.reset();
    await loadProperties();
    flash("Property added successfully");
  };

  const submitEnquiry = async (event, property) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const response = await fetch(`/api/properties/${property.id}/enquiries`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${session.token}` },
      body: JSON.stringify({ message: data.get("message") })
    });
    if (!response.ok) {
      const error = await response.json();
      return flash(error.error || "Unable to send enquiry");
    }
    setEnquiryProperty(null);
    flash("Enquiry sent. The admin can now follow up.");
  };

  const deleteProperty = async id => {
    const response = await fetch(`/api/properties/${id}`, {
      method: "DELETE",
      headers: { Authorization: `Bearer ${session.token}` }
    });
    if (response.ok) {
      await loadProperties();
      flash("Property deleted");
    } else {
      const error = await response.json();
      flash(error.error || "Unable to delete property");
    }
  };

  const submitAppointment = async event => {
    event.preventDefault();
    const form = event.currentTarget;
    const payload = Object.fromEntries(new FormData(form).entries());
    const response = await fetch("/api/appointments", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${session.token}` },
      body: JSON.stringify(payload)
    });
    if (!response.ok) {
      const error = await response.json();
      return flash(error.error || "Unable to schedule appointment");
    }
    setAppointmentDialogOpen(false);
    form.reset();
    await loadAppointments();
    flash("Appointment scheduled");
  };

  const updateAppointmentStatus = async (id, status) => {
    const response = await fetch(`/api/appointments/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${session.token}` },
      body: JSON.stringify({ status })
    });
    if (!response.ok) {
      const error = await response.json();
      flash(error.error || "Unable to update appointment");
      await loadAppointments();
      return;
    }
    await loadAppointments();
    flash("Appointment updated");
  };

  const saveAccount = account => {
    const updatedSession = { ...session, ...account };
    localStorage.setItem("estately-session", JSON.stringify(updatedSession));
    setSession(updatedSession);
  };

  const finishAccountDeletion = () => {
    localStorage.removeItem("estately-session");
    setSession(null);
    setSection("properties");
  };

  const navItems = [
    ...(session?.role === "admin"
      ? [["dashboard", "Dashboard"], ["properties", "Properties"], ["users", "Registered users"], ["enquiries", "Enquiries"], ["clients", "Clients"], ["appointments", "Appointments"], ["messages", "Messages"], ["reports", "Reports"]]
      : [["properties", "Browse properties"]])
  ];

  const runSearch = event => {
    setSearch(event.target.value);
    if (event.target.value.trim()) setSection("properties");
  };

  useEffect(() => {
    const timeout = window.setTimeout(loadProperties, 180);
    return () => window.clearTimeout(timeout);
  }, [search]);

  if (!session) {
    return <LoginScreen onLogin={user => {
      localStorage.setItem("estately-session", JSON.stringify(user));
      setSession(user);
      setSection(user.role === "admin" ? "dashboard" : "properties");
    }} />;
  }

  return (
    <div className="app-shell">
      <aside className={`sidebar ${mobileOpen ? "open" : ""}`}>
        <button className="brand" onClick={() => setSection("dashboard")}><span className="brand-mark">{icons.properties}</span><span>Estately</span></button>
        <nav className="main-nav">
          {navItems.map(([key, label]) => (
            <button key={key} className={`nav-item ${section === key ? "active" : ""}`} onClick={() => { setSection(key); setMobileOpen(false); }}>
              {icons[key] || icons.clients}<span>{label}</span>{key === "messages" && <b className="nav-badge">3</b>}
            </button>
          ))}
        </nav>
        <div className="sidebar-footer">
          <button className={`nav-item ${section === "settings" ? "active" : ""}`} onClick={() => setSection("settings")}>{icons.settings}<span>Settings</span></button>
          <div className="profile"><div className="avatar">{session.name.split(" ").map(word => word[0]).join("").slice(0,2).toUpperCase()}</div><div><strong>{session.name}</strong><small>{session.role === "admin" ? "Administrator" : "User"}</small></div></div>
          <button className="logout-button" onClick={logout}><span aria-hidden="true">↪</span> Log out</button>
        </div>
      </aside>

      <main className="main-content">
        <header className="topbar">
          <button className="mobile-menu" onClick={() => setMobileOpen(!mobileOpen)}>☰</button>
          <div className="search-wrap">{icons.search}<input value={search} onChange={runSearch} placeholder="Search properties, clients..." /><kbd>⌘ K</kbd></div>
          <div className="topbar-actions"><button className="icon-button notification">{icons.bell}<i /></button><button className="topbar-logout" onClick={logout}><span aria-hidden="true">↪</span> Log out</button><button className="primary-button" onClick={() => setDialogOpen(true)}><span>+</span> Add property</button></div>
        </header>

        {(section === "dashboard" || section === "properties" || section === "users" || section === "enquiries" || section === "clients" || section === "appointments" || section === "settings") && (
          <div className="page">
            <PageHeading
              title={section === "dashboard" ? `Good morning, ${session.name}` : section === "users" ? "Registered users" : section === "enquiries" ? "Property enquiries" : section === "clients" ? "Clients" : section === "appointments" ? "Appointments" : section === "settings" ? "Manage account" : search ? "Search results" : "Properties"}
              eyebrow={section === "dashboard" ? "OVERVIEW" : section === "users" ? "USER MANAGEMENT" : section === "enquiries" ? "INBOX" : section === "clients" ? "CLIENT MANAGEMENT" : section === "appointments" ? "SCHEDULING" : section === "settings" ? "ACCOUNT SETTINGS" : "PORTFOLIO"}
              subtitle={section === "dashboard" ? "Here’s what’s happening with your properties today." : section === "users" ? "View accounts registered on your platform." : section === "enquiries" ? "Messages submitted by users interested in your listings." : section === "clients" ? "Registered users and their property enquiry history." : section === "appointments" ? "Schedule property visits and track appointment status." : section === "settings" ? "Update your sign-in details or manage your account." : session.role === "admin" ? "Manage and track your real estate listings." : "Browse homes and manage your property listings."}
              action={section === "properties" ? <button className="primary-button" onClick={() => setDialogOpen(true)}><span>+</span> Add property</button> : section === "appointments" ? <button className="primary-button" onClick={() => setAppointmentDialogOpen(true)}><span>+</span> Schedule appointment</button> : null}
            />

            {section === "users" ? (
              <RegisteredUsersTable users={registeredUsers} />
            ) : section === "enquiries" ? (
              <EnquiriesTable enquiries={enquiries} />
            ) : section === "clients" ? (
              <ClientsTable clients={clients} />
            ) : section === "appointments" ? (
              <AppointmentsTable appointments={appointments} onStatusChange={updateAppointmentStatus} />
            ) : section === "settings" ? (
              <AccountSettings session={session} onSaved={saveAccount} onDeleted={finishAccountDeletion} onNotice={flash} />
            ) : section === "dashboard" ? (
              <>
                <StatsGrid count={properties.length} />
                <DashboardGrid properties={properties} setSection={setSection} onEnquire={setEnquiryProperty} />
              </>
            ) : (
              <PropertiesTable properties={properties} filter={filter} setFilter={setFilter} sort={sort} setSort={setSort} deleteProperty={deleteProperty} onEnquire={setEnquiryProperty} isAdmin={session.role === "admin"} />
            )}
          </div>
        )}

        {!["dashboard", "properties", "users", "enquiries", "clients", "appointments", "settings"].includes(section) && <div className="page"><div className="empty-state"><div className="empty-icon">{icons.properties}</div><h1>{section[0].toUpperCase() + section.slice(1)}</h1><p>This workspace is ready for your next real estate workflow.</p></div></div>}
      </main>

      {dialogOpen && <PropertyDialog onClose={() => setDialogOpen(false)} onSubmit={submitProperty} />}
      {appointmentDialogOpen && <AppointmentDialog clients={clients} properties={properties} onClose={() => setAppointmentDialogOpen(false)} onSubmit={submitAppointment} />}
      {enquiryProperty && <PropertyDetailsDialog property={enquiryProperty} onClose={() => setEnquiryProperty(null)} onSubmit={submitEnquiry} />}
      {toast && <div className="toast show">{toast}</div>}
    </div>
  );
}

function LoginScreen({ onLogin }) {
  const [mode, setMode] = useState("login");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const submit = async event => {
    event.preventDefault();
    setError("");
    setLoading(true);
    const data = new FormData(event.currentTarget);
    const payload = Object.fromEntries(data.entries());
    const endpoint = mode === "login" ? "/api/auth/login" : "/api/auth/register";
    try {
      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Unable to continue.");
      onLogin(result);
    } catch (loginError) {
      setError(loginError.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="login-screen">
      <section className="login-brand">
        <div className="login-logo"><div className="brand-login-mark">{icons.properties}</div><h1>Estately</h1></div>
        <div className="login-hero-copy">
          <span className="hero-kicker">A BETTER WAY TO FIND HOME</span>
          <h2>Find a place<br />to call home.</h2>
          <p>Explore properties that fit your life. Sign in to discover listings and manage your next move.</p>
          <div className="hero-property-card"><div className="hero-property-icon">{icons.properties}</div><div><strong>Find your next chapter</strong><span>Thoughtful homes, all in one place</span></div><b>↗</b></div>
        </div>
        <div className="login-brand-footer"><span>Discover a home that feels like yours.</span><span>01 / 03</span></div>
      </section>
      <form className="login-card" onSubmit={submit}>
        <p className="eyebrow">{mode === "login" ? "WELCOME HOME" : "GET STARTED"}</p>
        <h2>{mode === "login" ? "Sign in to explore" : "Create your account"}</h2>
        {mode === "register" && <label>Full name<input name="name" required placeholder="Your name"/></label>}
        <label>Email address<input name="email" type="email" required placeholder="you@example.com"/></label>
        <label>Password<input name="password" type="password" required minLength={mode === "register" ? 6 : 1} placeholder="Enter your password"/></label>
        {error && <div className="login-error">{error}</div>}
        <button className="primary-button login-submit" type="submit" disabled={loading}>{loading ? "Please wait..." : mode === "login" ? "Sign in" : "Create account"}</button>
        <button type="button" className="login-switch" onClick={() => { setMode(mode === "login" ? "register" : "login"); setError(""); }}>
          {mode === "login" ? "New user? Create an account" : "Already have an account? Sign in"}
        </button>
        {mode === "login" && import.meta.env.DEV && <div className="demo-accounts"><strong>Demo accounts</strong><span>Admin: admin@estately.com / admin123</span><span>User: user@estately.com / user123</span></div>}
      </form>
    </main>
  );
}

function PageHeading({ title, eyebrow, subtitle, action }) {
  return <section className="page-heading"><div><p className="eyebrow">{eyebrow}</p><h1>{title}</h1><p>{subtitle}</p></div>{action || <button className="date-button">▣ &nbsp; Oct 24, 2026</button>}</section>;
}

function StatsGrid({ count }) {
  const stats = [["Total properties", count || 48, "properties", "green", "↗ 12%"], ["Properties sold", 32, "dashboard", "blue", "↗ 8%"], ["Active clients", 156, "clients", "purple", "↗ 18%"], ["Revenue", "$1.24M", "reports", "orange", "↗ 6%"]];
  return <section className="stats-grid">{stats.map(([label, value, icon, color, trend]) => <article className="stat-card" key={label}><div className={`stat-icon ${color}`}>{icons[icon] || icons.properties}</div><div><p>{label}</p><strong>{value}</strong></div><span className="trend up">{trend}</span></article>)}</section>;
}

function DashboardGrid({ properties, setSection, onEnquire }) {
  return (
    <>
      <section className="dashboard-grid">
        <article className="panel chart-panel">
          <div className="panel-header"><div><h2>Revenue overview</h2><p>Monthly revenue performance</p></div><select aria-label="Chart period"><option>Last 6 months</option><option>Last year</option></select></div>
          <div className="chart-summary"><strong>$1,240,000</strong><span className="trend up">↗ 12.5%</span><small>vs previous period</small></div>
          <div className="chart"><div className="y-labels"><span>$300K</span><span>$200K</span><span>$100K</span><span>$0</span></div><div className="chart-area"><i/><i/><i/><svg viewBox="0 0 620 220" preserveAspectRatio="none"><defs><linearGradient id="areaFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#3ca86b" stopOpacity=".28"/><stop offset="100%" stopColor="#3ca86b" stopOpacity="0"/></linearGradient></defs><path className="area" d="M0 168 C55 150 65 125 105 133 S170 105 205 118 S270 75 310 91 S365 125 410 105 S470 55 510 72 S575 42 620 48 L620 220 L0 220 Z"/><path className="line" d="M0 168 C55 150 65 125 105 133 S170 105 205 118 S270 75 310 91 S365 125 410 105 S470 55 510 72 S575 42 620 48"/></svg><div className="x-labels"><span>May</span><span>Jun</span><span>Jul</span><span>Aug</span><span>Sep</span><span>Oct</span><span>Nov</span></div></div></div>
        </article>
        <article className="panel activity-panel"><div className="panel-header"><div><h2>Recent activity</h2><p>Latest updates</p></div><button className="text-button">View all</button></div><div className="activity-list">{[
          ["✓","green","Property sold","Ocean View Villa","18 minutes ago"],["＋","blue","New inquiry","Sarah Johnson","1 hour ago"],["⌖","purple","Viewing scheduled","Skyline Apartment","3 hours ago"],["✎","orange","Contract updated","Maple Residence","5 hours ago"]
        ].map(([icon,color,title,body,time]) => <div className="activity-item" key={title}><div className={`activity-icon ${color}`}>{icon}</div><div><strong>{title}</strong><p>{body}</p><small>{time}</small></div></div>)}</div></article>
      </section>
      <section className="panel properties-panel"><div className="panel-header"><div><h2>Featured properties</h2><p>Your recently listed properties</p></div><button className="text-button" onClick={() => setSection("properties")}>View all properties →</button></div><div className="property-grid">{properties.slice(0,3).map(property => <PropertyCard key={property.id} property={property} onEnquire={onEnquire}/>)}</div></section>
    </>
  );
}

function PropertyCard({ property, onEnquire }) {
  const enquiryText = `Hello, I am interested in ${property.name} in ${property.location}. Please share availability and details.`;
  return <article className="property-card"><button className="property-image property-open" onClick={() => onEnquire(property)} aria-label={`View ${property.name}`} style={property.image ? { backgroundImage:`url('${property.image}')` } : undefined}><span className="property-status">{property.status}</span>{!property.image && <span className="photo-placeholder">{icons.properties}</span>}</button><div className="property-card-body"><h3><button className="property-name-link" onClick={() => onEnquire(property)}>{property.name}</button></h3><span className="location">{property.location}</span>{property.description && <p className="property-description">{property.description}</p>}<div className="property-meta"><strong>{property.price ? formatPrice(property.price, property.currency) : "Contact for price"}</strong><span>{property.beds ? `${property.beds} beds` : "Details on enquiry"}{property.baths ? ` · ${property.baths} baths` : ""}</span></div><div className="property-card-actions"><button className="secondary-button" onClick={() => onEnquire(property)}>View details</button>{property.contact_phone && <a className="contact-link" href={whatsAppLink(property.contact_phone, enquiryText)} target="_blank" rel="noreferrer">WhatsApp ↗</a>}</div></div></article>;
}

function PropertiesTable({ properties, filter, setFilter, sort, setSort, deleteProperty, onEnquire, isAdmin }) {
  return <section className="panel table-panel"><div className="table-toolbar"><div className="filter-tabs">{["All","For Sale","For Rent","Sold"].map(item => <button key={item} className={`filter-tab ${filter === item ? "active":""}`} onClick={() => setFilter(item)}>{item}</button>)}</div><select value={sort} onChange={event => setSort(event.target.value)}><option value="newest">Newest first</option><option value="price-high">Price: high to low</option><option value="price-low">Price: low to high</option></select></div><div className="property-table-wrap"><table className="property-table"><thead><tr><th>Property</th><th>Type</th><th>Price</th><th>Contact</th><th>Status</th><th>Updated</th><th>Actions</th></tr></thead><tbody>{properties.map(property => <tr key={property.id}><td><div className="property-table-name"><button className="property-table-thumb property-open" onClick={() => onEnquire(property)} aria-label={`View ${property.name}`} style={property.image ? { backgroundImage:`url('${property.image}')` } : undefined}>{!property.image && icons.properties}</button><div><strong><button className="property-name-link" onClick={() => onEnquire(property)}>{property.name}</button></strong><small>{property.location}</small>{property.description && <small className="property-description">{property.description}</small>}</div></div></td><td>{property.type}</td><td><strong>{property.price ? formatPrice(property.price, property.currency) : "Contact for price"}</strong></td><td>{property.contact_phone ? <a className="phone-link" href={phoneLink(property.contact_phone)}>{formatPhone(property.contact_phone)}</a> : "—"}</td><td><span className={`status-pill ${property.status === "For Rent" ? "status-for-rent" : property.status === "Sold" ? "status-sold" : "status-for-sale"}`}>{property.status}</span></td><td>{property.updated}</td><td className="property-actions"><button className="text-button" onClick={() => onEnquire(property)}>View details</button>{property.source_url && <a className="source-link" href={property.source_url} target="_blank" rel="noreferrer">Source</a>}{isAdmin && <button className="row-action" title="Delete property" onClick={() => deleteProperty(property.id)}>×</button>}</td></tr>)}</tbody></table></div></section>;
}

function RegisteredUsersTable({ users }) {
  return <section className="panel table-panel users-panel"><div className="users-summary"><div><strong>{users.length}</strong><span> registered user{users.length === 1 ? "" : "s"}</span></div></div><div className="property-table-wrap"><table className="property-table"><thead><tr><th>User</th><th>Email</th><th>Account type</th><th>Registered</th></tr></thead><tbody>{users.map(user => <tr key={user.id}><td><div className="registered-user"><span className="avatar">{user.name.split(" ").map(word => word[0]).join("").slice(0,2).toUpperCase()}</span><strong>{user.name}</strong></div></td><td>{user.email}</td><td><span className="status-pill status-for-sale">User</span></td><td>{user.created_at ? new Date(user.created_at).toLocaleDateString() : "—"}</td></tr>)}</tbody></table>{users.length === 0 && <div className="users-empty">No user accounts have registered yet.</div>}</div></section>;
}

function EnquiriesTable({ enquiries }) {
  return <section className="panel table-panel"><div className="users-summary"><strong>{enquiries.length}</strong><span> enquiry{enquiries.length === 1 ? "" : "ies"}</span></div><div className="property-table-wrap"><table className="property-table"><thead><tr><th>From</th><th>Property</th><th>Message</th><th>Received</th></tr></thead><tbody>{enquiries.map(enquiry => <tr key={enquiry.id}><td><strong>{enquiry.user_name}</strong><br/><small>{enquiry.user_email}</small></td><td><strong>{enquiry.property_name}</strong><br/><small>{enquiry.property_location}</small></td><td className="enquiry-message">{enquiry.message}</td><td>{new Date(enquiry.created_at).toLocaleString()}</td></tr>)}</tbody></table>{enquiries.length === 0 && <div className="users-empty">No enquiries received yet.</div>}</div></section>;
}

function AccountSettings({ session, onSaved, onDeleted, onNotice }) {
  const [name, setName] = useState(session.name);
  const [email, setEmail] = useState(session.email);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [deletePassword, setDeletePassword] = useState("");
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const saveChanges = async event => {
    event.preventDefault();
    setSaving(true);
    try {
      const response = await fetch("/api/account", {
        method: "PUT",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${session.token}` },
        body: JSON.stringify({ name, email, current_password: currentPassword, new_password: newPassword })
      });
      const result = await response.json();
      if (!response.ok) return onNotice(result.error || "Unable to update account");
      onSaved(result);
      setCurrentPassword("");
      setNewPassword("");
      onNotice("Account details updated");
    } catch (error) {
      onNotice(error.message || "Unable to update account");
    } finally {
      setSaving(false);
    }
  };

  const deleteAccount = async event => {
    event.preventDefault();
    setDeleting(true);
    try {
      const response = await fetch("/api/account", {
        method: "DELETE",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${session.token}` },
        body: JSON.stringify({ password: deletePassword })
      });
      if (!response.ok) {
        const result = await response.json();
        return onNotice(result.error || "Unable to delete account");
      }
      onDeleted();
    } catch (error) {
      onNotice(error.message || "Unable to delete account");
    } finally {
      setDeleting(false);
    }
  };

  return <>
    <div className="account-settings-grid">
      <form className="panel account-panel" onSubmit={saveChanges}>
        <div className="account-panel-heading"><h2>Personal details</h2><p>Change your account name, email, or password.</p></div>
        <div className="account-fields">
          <label>Full name<input name="name" autoComplete="name" required value={name} onChange={event => setName(event.target.value)} /></label>
          <label>Email address<input name="email" type="email" autoComplete="email" required value={email} onChange={event => setEmail(event.target.value)} /></label>
          <label>Current password<input name="current_password" type="password" autoComplete="current-password" required value={currentPassword} onChange={event => setCurrentPassword(event.target.value)} /></label>
          <label>New password <span className="optional-label">(optional)</span><input name="new_password" type="password" autoComplete="new-password" minLength="6" value={newPassword} onChange={event => setNewPassword(event.target.value)} placeholder="Leave blank to keep current password" /></label>
        </div>
        <div className="account-actions"><button className="primary-button" type="submit" disabled={saving || !currentPassword}>{saving ? "Saving..." : "Save changes"}</button></div>
      </form>
      <section className="panel danger-panel">
        <p className="eyebrow">DANGER ZONE</p>
        <h2>Delete account</h2>
        <p>{session.role === "admin" ? "Your property listings will be transferred to another administrator. The last administrator account cannot be deleted." : "Your account, property listings, related enquiries, and appointments will be permanently deleted."}</p>
        <button className="danger-button" type="button" onClick={() => setDeleteDialogOpen(true)}>Delete my account</button>
      </section>
    </div>
    {deleteDialogOpen && <div className="dialog-backdrop" onMouseDown={event => event.target === event.currentTarget && setDeleteDialogOpen(false)}>
      <form className="property-dialog account-delete-dialog" onSubmit={deleteAccount}>
        <div className="dialog-header"><div><p className="eyebrow">PERMANENT ACTION</p><h2>Delete account</h2></div><button type="button" className="dialog-close" onClick={() => setDeleteDialogOpen(false)} aria-label="Close">×</button></div>
        <div className="account-delete-body"><p>This permanently deletes your account. Enter your current password to confirm.</p><label>Current password<input type="password" autoComplete="current-password" required value={deletePassword} onChange={event => setDeletePassword(event.target.value)} /></label></div>
        <div className="dialog-actions"><button type="button" className="secondary-button" onClick={() => setDeleteDialogOpen(false)}>Cancel</button><button type="submit" className="danger-button" disabled={deleting || !deletePassword}>{deleting ? "Deleting..." : "Delete permanently"}</button></div>
      </form>
    </div>}
  </>;
}

function ClientsTable({ clients }) {
  return <section className="panel table-panel users-panel">
    <div className="users-summary"><strong>{clients.length}</strong><span> client{clients.length === 1 ? "" : "s"} · registered users and enquiry activity</span></div>
    <div className="property-table-wrap"><table className="property-table clients-table">
      <thead><tr><th>Client</th><th>Email</th><th>Registered</th><th>Enquiries</th><th>Interested properties</th></tr></thead>
      <tbody>{clients.map(client => <tr key={client.id}>
        <td><div className="registered-user"><span className="avatar">{client.name.split(" ").map(word => word[0]).join("").slice(0, 2).toUpperCase()}</span><strong>{client.name}</strong></div></td>
        <td>{client.email}</td>
        <td>{client.created_at ? new Date(client.created_at).toLocaleDateString() : "—"}</td>
        <td>{client.enquiry_count}</td>
        <td>{client.interested_properties ? client.interested_properties.split(",").join(", ") : "No property enquiries yet"}</td>
      </tr>)}</tbody>
    </table>{clients.length === 0 && <div className="users-empty">Clients will appear here when people register.</div>}</div>
  </section>;
}

function AppointmentsTable({ appointments, onStatusChange }) {
  return <section className="panel table-panel users-panel">
    <div className="users-summary"><strong>{appointments.length}</strong><span> appointment{appointments.length === 1 ? "" : "s"}</span></div>
    <div className="property-table-wrap"><table className="property-table appointments-table">
      <thead><tr><th>Client</th><th>Property</th><th>Date and time</th><th>Notes</th><th>Status</th></tr></thead>
      <tbody>{appointments.map(appointment => <tr key={appointment.id}>
        <td><strong>{appointment.client_name}</strong><br/><small>{appointment.client_email}</small></td>
        <td><strong>{appointment.property_name}</strong><br/><small>{appointment.property_location}</small></td>
        <td>{new Date(appointment.scheduled_at).toLocaleString()}</td>
        <td>{appointment.notes || "—"}</td>
        <td><select className="appointment-status" aria-label={`Status for ${appointment.client_name}'s appointment`} value={appointment.status} onChange={event => onStatusChange(appointment.id, event.target.value)}>
          <option>Scheduled</option><option>Completed</option><option>Cancelled</option>
        </select></td>
      </tr>)}</tbody>
    </table>{appointments.length === 0 && <div className="users-empty">No appointments yet. Schedule a property visit to get started.</div>}</div>
  </section>;
}

function AppointmentDialog({ clients, properties, onClose, onSubmit }) {
  return <div className="dialog-backdrop" onMouseDown={event => event.target === event.currentTarget && onClose()}>
    <form className="property-dialog" onSubmit={onSubmit}>
      <div className="dialog-header"><div><p className="eyebrow">PROPERTY VISIT</p><h2>Schedule appointment</h2></div><button type="button" className="dialog-close" onClick={onClose}>×</button></div>
      <div className="form-grid">
        <label className="full">Client<select name="client_id" required defaultValue=""><option value="" disabled>Select a registered client</option>{clients.map(client => <option key={client.id} value={client.id}>{client.name} · {client.email}</option>)}</select></label>
        <label className="full">Property<select name="property_id" required defaultValue=""><option value="" disabled>Select a property</option>{properties.map(property => <option key={property.id} value={property.id}>{property.name} · {property.location}</option>)}</select></label>
        <label className="full">Date and time<input name="scheduled_at" type="datetime-local" required /></label>
        <label className="full">Notes<textarea name="notes" rows="3" placeholder="Meeting point or other details" /></label>
      </div>
      <div className="dialog-actions"><button type="button" className="secondary-button" onClick={onClose}>Cancel</button><button type="submit" className="primary-button" disabled={!clients.length || !properties.length}>Schedule</button></div>
    </form>
  </div>;
}

function PropertyDetailsDialog({ property, onClose, onSubmit }) {
  const defaultMessage = `Hello, I am interested in ${property.name} in ${property.location}. Please share availability and details.`;
  const [message, setMessage] = useState(defaultMessage);
  return <div className="dialog-backdrop" onMouseDown={event => event.target === event.currentTarget && onClose()}><section className="property-dialog property-details-dialog" aria-labelledby="property-details-title"><div className="property-details-image" style={property.image ? { backgroundImage:`url('${property.image}')` } : undefined}>{!property.image && icons.properties}<span className={`status-pill ${property.status === "For Rent" ? "status-for-rent" : "status-for-sale"}`}>{property.status}</span><button type="button" className="dialog-close details-close" onClick={onClose} aria-label="Close property details">×</button></div><div className="property-details-body"><p className="eyebrow">PROPERTY DETAILS</p><div className="property-details-title"><div><h2 id="property-details-title">{property.name}</h2><p className="property-detail-location">{property.location}</p></div><strong className="property-detail-price">{property.price ? formatPrice(property.price, property.currency) : "Contact for price"}</strong></div>{property.description && <p className="property-detail-description">{property.description}</p>}<div className="property-facts"><div><span>Owner / listing contact</span><strong>{property.listed_by_name || "Name not listed"}</strong></div><div><span>Contact number</span>{property.contact_phone ? <a href={phoneLink(property.contact_phone)}>{formatPhone(property.contact_phone)}</a> : <strong>Not provided</strong>}</div><div><span>Property type</span><strong>{property.type}</strong></div><div><span>Bedrooms / bathrooms</span><strong>{property.beds || "—"} / {property.baths || "—"}</strong></div></div>{property.source_url && <a className="source-link details-source" href={property.source_url} target="_blank" rel="noreferrer">View original listing ↗</a>}<form className="enquiry-form details-enquiry" onSubmit={event => onSubmit(event, property)}><label htmlFor="enquiry-message">Message to listing contact</label><textarea id="enquiry-message" name="message" maxLength="5000" required value={message} onChange={event => setMessage(event.target.value)}/><small>WhatsApp opens a message draft to the listing contact. In-app enquiries are saved for the administrator to follow up.</small><div className="dialog-actions enquiry-actions">{property.contact_phone && <a className="whatsapp-button" href={whatsAppLink(property.contact_phone, message)} target="_blank" rel="noreferrer">Message on WhatsApp ↗</a>}<button type="submit" className="primary-button">Send in-app enquiry</button></div></form></div></section></div>;
}

function PropertyDialog({ onClose, onSubmit }) {
  const [preview, setPreview] = useState("");
  useEffect(() => {
    if (!preview) return undefined;
    return () => URL.revokeObjectURL(preview);
  }, [preview]);

  return <div className="dialog-backdrop" onMouseDown={event => event.target === event.currentTarget && onClose()}>
    <form className="property-dialog" onSubmit={onSubmit}>
      <div className="dialog-header"><div><p className="eyebrow">NEW LISTING</p><h2>Add property</h2></div><button type="button" className="dialog-close" onClick={onClose}>×</button></div>
      <div className="form-grid">
        <label className="full">Property name<input name="name" required placeholder="e.g. Sunset Villas"/></label>
        <label>Location<input name="location" required placeholder="City, State"/></label>
        <label>Price<input name="price" required type="number" min="1" placeholder="850000"/></label>
        <label>Currency<select name="currency"><option value="USD">USD ($)</option><option value="INR">INR (₹)</option></select></label>
        <label>Contact phone<input name="contact_phone" type="tel" placeholder="+91 98765 43210"/></label>
        <label>Type<select name="type"><option>Apartment</option><option>Villa</option><option>House</option><option>Office</option><option>Land</option></select></label>
        <label>Status<select name="status"><option>For Sale</option><option>For Rent</option><option>Sold</option></select></label>
        <label>Beds<input name="beds" type="number" min="0" defaultValue="3"/></label>
        <label>Baths<input name="baths" type="number" min="0" defaultValue="2"/></label>
        <label className="full">Property picture<input name="image" type="file" accept="image/jpeg,image/png,image/webp" onChange={event => setPreview(event.target.files[0] ? URL.createObjectURL(event.target.files[0]) : "")}/><small className="picture-help">JPG, PNG, or WebP · up to 5 MB</small></label>
        {preview && <img className="property-upload-preview" src={preview} alt="Selected property preview"/>}
        <label className="full">Description<textarea name="description" rows="3" placeholder="Property details and area"/></label>
      </div>
      <div className="dialog-actions"><button type="button" className="secondary-button" onClick={onClose}>Cancel</button><button type="submit" className="primary-button">Add property</button></div>
    </form>
  </div>;
}

createRoot(document.getElementById("root")).render(<App />);
