import express from "express";
import cors from "cors";
import multer from "multer";
import initSqlJs from "sql.js";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import crypto from "crypto";

const app = express();
const port = process.env.PORT || 4000;
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dataDir = path.join(__dirname, "..", "data");
const databasePath = path.join(dataDir, "estately.sqlite");
const uploadDir = path.join(dataDir, "uploads");

app.use(cors());
app.use(express.json());

fs.mkdirSync(dataDir, { recursive: true });
fs.mkdirSync(uploadDir, { recursive: true });
const SQL = await initSqlJs();
const db = fs.existsSync(databasePath)
  ? new SQL.Database(fs.readFileSync(databasePath))
  : new SQL.Database();

db.run(`
  CREATE TABLE IF NOT EXISTS properties (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    location TEXT NOT NULL,
    price INTEGER NOT NULL,
    type TEXT NOT NULL,
    status TEXT NOT NULL,
    beds INTEGER NOT NULL DEFAULT 0,
    baths INTEGER NOT NULL DEFAULT 0,
    image TEXT,
    updated TEXT NOT NULL,
    currency TEXT NOT NULL DEFAULT 'USD',
    contact_phone TEXT,
    contact_name TEXT,
    description TEXT,
    source_url TEXT,
    owner_id INTEGER
  )
`);

db.run(`
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    role TEXT NOT NULL CHECK(role IN ('admin','user')),
    created_at TEXT
  )
`);

db.run(`
  CREATE TABLE IF NOT EXISTS sessions (
    token TEXT PRIMARY KEY,
    user_id INTEGER NOT NULL,
    created_at TEXT NOT NULL,
    FOREIGN KEY(user_id) REFERENCES users(id)
  )
`);

const userColumns = db.exec("PRAGMA table_info(users)");
if (!userColumns[0]?.values.some(column => column[1] === "created_at")) {
  db.run("ALTER TABLE users ADD COLUMN created_at TEXT");
}

const propertyColumns = db.exec("PRAGMA table_info(properties)");
const propertyColumnNames = propertyColumns[0]?.values.map(column => column[1]) || [];
if (!propertyColumnNames.includes("owner_id")) db.run("ALTER TABLE properties ADD COLUMN owner_id INTEGER");
if (!propertyColumnNames.includes("currency")) db.run("ALTER TABLE properties ADD COLUMN currency TEXT NOT NULL DEFAULT 'USD'");
if (!propertyColumnNames.includes("contact_phone")) db.run("ALTER TABLE properties ADD COLUMN contact_phone TEXT");
if (!propertyColumnNames.includes("contact_name")) db.run("ALTER TABLE properties ADD COLUMN contact_name TEXT");
if (!propertyColumnNames.includes("description")) db.run("ALTER TABLE properties ADD COLUMN description TEXT");
if (!propertyColumnNames.includes("source_url")) db.run("ALTER TABLE properties ADD COLUMN source_url TEXT");
db.run("CREATE UNIQUE INDEX IF NOT EXISTS idx_properties_source_url ON properties(source_url) WHERE source_url IS NOT NULL AND source_url <> ''");

db.run(`
  CREATE TABLE IF NOT EXISTS enquiries (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    property_id INTEGER NOT NULL,
    user_id INTEGER NOT NULL,
    message TEXT NOT NULL,
    created_at TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'New',
    FOREIGN KEY(property_id) REFERENCES properties(id) ON DELETE CASCADE,
    FOREIGN KEY(user_id) REFERENCES users(id)
  )
`);

db.run(`
  CREATE TABLE IF NOT EXISTS appointments (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    client_id INTEGER NOT NULL,
    property_id INTEGER NOT NULL,
    scheduled_at TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'Scheduled',
    notes TEXT,
    created_at TEXT NOT NULL,
    FOREIGN KEY(client_id) REFERENCES users(id),
    FOREIGN KEY(property_id) REFERENCES properties(id)
  )
`);

function hashPassword(password) {
  const salt = crypto.randomBytes(16);
  const hash = crypto.scryptSync(password, salt, 64);
  return `scrypt$${salt.toString("hex")}$${hash.toString("hex")}`;
}

function verifyPassword(password, storedHash) {
  if (storedHash.startsWith("scrypt$")) {
    const [, saltHex, hashHex] = storedHash.split("$");
    const expected = Buffer.from(hashHex, "hex");
    const actual = crypto.scryptSync(password, Buffer.from(saltHex, "hex"), expected.length);
    return expected.length === actual.length && crypto.timingSafeEqual(expected, actual);
  }

  const expected = Buffer.from(storedHash, "hex");
  const actual = Buffer.from(crypto.createHash("sha256").update(password).digest("hex"), "hex");
  return expected.length === actual.length && crypto.timingSafeEqual(expected, actual);
}

function seedUsers() {
  const production = process.env.NODE_ENV === "production";
  const adminEmail = String(process.env.ADMIN_EMAIL || (production ? "" : "admin@estately.com")).trim().toLowerCase();
  const adminPassword = process.env.ADMIN_PASSWORD || (production ? "" : "admin123");
  const adminName = String(process.env.ADMIN_NAME || "Kruthika").trim();

  const adminCount = db.exec("SELECT COUNT(*) AS count FROM users WHERE role = 'admin'")[0]?.values[0][0] || 0;
  if (adminCount === 0) {
    if (!adminEmail || !adminPassword || (production && adminPassword.length < 12)) {
      throw new Error("Set ADMIN_EMAIL and ADMIN_PASSWORD (at least 12 characters) before starting in production.");
    }

    const statement = db.prepare("INSERT INTO users (name,email,password_hash,role,created_at) VALUES (?,?,?,?,?)");
    statement.run([adminName || "Administrator", adminEmail, hashPassword(adminPassword), "admin", new Date().toISOString()]);
    statement.free();
  }

  if (!production) {
    const demoUserCount = db.exec("SELECT COUNT(*) AS count FROM users WHERE email = 'user@estately.com'")[0]?.values[0][0] || 0;
    if (demoUserCount === 0) {
      const statement = db.prepare("INSERT INTO users (name,email,password_hash,role,created_at) VALUES (?,?,?,?,?)");
      statement.run(["Demo User", "user@estately.com", hashPassword("user123"), "user", new Date().toISOString()]);
      statement.free();
    }
  }
  persist();
}

function persist() {
  fs.writeFileSync(databasePath, Buffer.from(db.export()));
}

function seedProperties() {
  if (process.env.NODE_ENV === "production") return;
  const count = db.exec("SELECT COUNT(*) AS count FROM properties")[0]?.values[0][0] || 0;
  if (count === 0) {
    const seed = [
      ["Ocean View Villa", "Malibu, California", 1250000, "Villa", "For Sale", 4, 3, "https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?auto=format&fit=crop&w=900&q=85", "Today"],
      ["Skyline Apartments", "Austin, Texas", 680000, "Apartment", "For Rent", 2, 2, "https://images.unsplash.com/photo-1600566753086-00f18fb6b3ea?auto=format&fit=crop&w=900&q=85", "Yesterday"],
      ["Maple Residence", "Seattle, Washington", 920000, "House", "Sold", 3, 2, "https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=900&q=85", "Oct 22"]
    ];
    const statement = db.prepare("INSERT INTO properties (name,location,price,type,status,beds,baths,image,updated) VALUES (?,?,?,?,?,?,?,?,?)");
    seed.forEach(row => statement.run(row));
    statement.free();
    persist();
  }
}

seedProperties();
seedUsers();

function seedBengaluruProperties() {
  const adminId = db.exec("SELECT id FROM users WHERE role = 'admin' ORDER BY id LIMIT 1")[0]?.values[0][0];
  if (!adminId) throw new Error("Cannot seed public listings without an administrator account.");

  const listings = [
    {
      name: "2BHK + 2BHK Multi-Unit Building",
      location: "Jayanagar 1st Block, Bengaluru",
      price: 29000000, type: "Multi-unit building", status: "For Sale", beds: 4, baths: 2,
      currency: "INR", contact_phone: "8105950350", contact_name: "EBPS 7 · eBangalore Property Solutions",
      description: "Two 2BHK units on a 30×40 ft east-facing site. 2,600 sq ft built-up area. Listed Dec 11, 2026.",
      source_url: "https://ebangaloreproperty.com/property/jayanagar-2bhk2bhk-2-units-building-for-sale/",
      updated: "Dec 11, 2026"
    },
    {
      name: "New Semi-Furnished 2BHK Apartment",
      location: "Hoskote, Old Madras Road, Bengaluru East",
      price: 7900000, type: "Apartment", status: "For Sale", beds: 2, baths: 2,
      currency: "INR", contact_phone: "8105950350", contact_name: "EBPS 7 · eBangalore Property Solutions",
      description: "1,037 sq ft, A Khata, OC & CC. Listed Oct 28, 2026.",
      source_url: "https://ebangaloreproperty.com/property/hoskote-2bhk-brand-apartment-for-sale/",
      updated: "Oct 28, 2026"
    },
    {
      name: "Semi-Furnished 2BHK Near Lalbagh Metro",
      location: "Bengaluru Central, near Lalbagh Metro",
      price: 10500000, type: "Apartment", status: "For Sale", beds: 2, baths: 2,
      currency: "INR", contact_phone: "8105950350", contact_name: "EBPS 7 · eBangalore Property Solutions",
      description: "1,069 sq ft resale apartment. Listed Oct 5, 2026.",
      source_url: "https://ebangaloreproperty.com/property/bangalore-central-2bhk-semifurnished-apartment-for-resale/",
      updated: "Oct 5, 2026"
    },
    {
      name: "4BHK Triplex + 1BHK Unit",
      location: "Abbigere, Jalahalli Extension, Bengaluru North",
      price: 28500000, type: "Independent house", status: "For Sale", beds: 5, baths: 5,
      currency: "INR", contact_phone: "8105950350", contact_name: "EBPS 7 · eBangalore Property Solutions",
      description: "4,500 sq ft built-up area on a 30×40 site, with lift. Listed Sep 1, 2026.",
      source_url: "https://ebangaloreproperty.com/property/jalahalli-4bhk-triplex-independent-house-for-sale/",
      updated: "Sep 1, 2026"
    },
    {
      name: "3BHK Duplex Independent House",
      location: "Shanti Nagar, near Richmond Circle, Bengaluru",
      price: 39000000, type: "Independent house", status: "For Sale", beds: 3, baths: 3,
      currency: "INR", contact_phone: "8105950350", contact_name: "EBPS 7 · eBangalore Property Solutions",
      description: "2,100 sq ft, 50×25 ft east-facing site. Listed Jul 28, 2026.",
      source_url: "https://ebangaloreproperty.com/property/shanti-nagar-3bhk-duplex-independent-house-for-resale/",
      updated: "Jul 28, 2026"
    },
    {
      name: "Semi-Furnished 3BHK Apartment",
      location: "Jayanagar 1st Block, near Madhavan Park",
      price: 18000000, type: "Apartment", status: "For Sale", beds: 3, baths: 2,
      currency: "INR", contact_phone: "8105950350", contact_name: "EBPS 7 · eBangalore Property Solutions",
      description: "1,300 sq ft apartment in a prime locality. Listed Apr 17, 2026.",
      source_url: "https://ebangaloreproperty.com/property/jayanagar-3bhk-semifurnished-apartment-for-resale/",
      updated: "Apr 17, 2026"
    },
    {
      name: "4BHK Independent House",
      location: "Adugodi Extension, Neelasandra, Bengaluru South",
      price: 42500000, type: "Independent house", status: "For Sale", beds: 4, baths: 4,
      currency: "INR", contact_phone: "8105950350", contact_name: "EBPS 7 · eBangalore Property Solutions",
      description: "2,100 sq ft house on a 40×56.5 ft east-facing site. Listed Apr 6, 2026.",
      source_url: "https://ebangaloreproperty.com/property/adugodi-4bhk-independent-house-for-sale/",
      updated: "Apr 6, 2026"
    },
    {
      name: "1RK, 1BHK & 2BHK Rental Homes",
      location: "Koramangala & HSR Layout, Bengaluru",
      price: 0, type: "Apartment", status: "For Rent", beds: 0, baths: 0,
      currency: "INR", contact_phone: "8197927016", contact_name: "Owner (name not listed)",
      description: "Multiple rental and lease options; 1RK, 1BHK and 2BHK. Contact owner for rates. Listed May 4, 2026.",
      source_url: "https://crewzo.in/260/apartment-in-bangalore-1rk-1bhk-2bhk-rent-houses-and-lease-houses-available-in-koramangala-hsr-layout-bangalore",
      image: "https://crewzo.in/storage/upload/thumbnail/1777897066_69f88e6a293f0.jpg",
      updated: "May 4, 2026"
    },
    {
      name: "North-Facing Residential Site",
      location: "Vijayanagar, Bengaluru",
      price: 79200000, type: "Land", status: "For Sale", beds: 0, baths: 0,
      currency: "INR", contact_phone: "9964833711", contact_name: "Owner (name not listed)",
      description: "2,400 sq ft (60×40 ft) site; advertised at ₹33,000/sq ft, negotiable. Total shown is calculated from the advertised area and rate. Listed Jun 17, 2026.",
      source_url: "https://crewzo.in/316/home-in-bangalore-premium-residential-site-for-sale-in-vijayanagar-bangalore",
      image: "https://crewzo.in/storage/upload/thumbnail/1781693904_6a327dd0bf529.jpg",
      updated: "Jun 17, 2026"
    },
    {
      name: "Independent G+2 Rental-Income House",
      location: "Bengaluru, Karnataka",
      price: 0, type: "Independent house", status: "For Sale", beds: 3, baths: 0,
      currency: "INR", contact_phone: "9886871151", contact_name: "Owner (name not listed)",
      description: "45×30 ft site with 1BHK, 2BHK and 1RK units; advertised rental income ₹50,000/month. Contact owner for price. Listed Jun 25, 2026.",
      source_url: "https://crewzo.in/321/home-in-bangalore-independent-g2-house-for-sale-in-bengaluru-4530-east-facing-rental-income-50000month",
      image: "https://crewzo.in/storage/upload/thumbnail/1782380649_6a3cf869abfe9.jpg",
      updated: "Jun 25, 2026"
    }
  ];

  const statement = db.prepare(`
    INSERT OR IGNORE INTO properties
      (name,location,price,type,status,beds,baths,image,updated,currency,contact_phone,contact_name,description,source_url,owner_id)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)
  `);
  listings.forEach(property => statement.run([
    property.name, property.location, property.price, property.type, property.status,
    property.beds, property.baths, property.image || null, property.updated, property.currency,
    property.contact_phone, property.contact_name, property.description, property.source_url, adminId
  ]));
  statement.free();

  const updateContact = db.prepare("UPDATE properties SET contact_name = ? WHERE source_url = ? AND (contact_name IS NULL OR contact_name = '')");
  listings.forEach(property => updateContact.run([property.contact_name, property.source_url]));
  updateContact.free();
  persist();
}

seedBengaluruProperties();

function rows(statement) {
  const result = [];
  while (statement.step()) result.push(statement.getAsObject());
  statement.free();
  return result;
}

app.get("/api/health", (_req, res) => res.json({ status: "ok" }));

function getUser(req) {
  const token = req.header("Authorization")?.replace(/^Bearer\s+/i, "");
  if (!token) return null;
  const statement = db.prepare("SELECT users.id,users.name,users.email,users.role FROM users JOIN sessions ON sessions.user_id = users.id WHERE sessions.token = ?");
  statement.bind([token]);
  return rows(statement)[0] || null;
}

const propertyImageUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024, files: 1 },
  fileFilter(_req, file, callback) {
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.mimetype)) {
      return callback(new Error("Upload a JPG, PNG, or WebP image."));
    }
    callback(null, true);
  }
});

function parsePropertyImage(req, res, next) {
  const user = getUser(req);
  if (!user) return res.status(401).json({ error: "Authentication required." });
  req.authenticatedUser = user;
  propertyImageUpload.single("image")(req, res, error => {
    if (!error) return next();
    if (error instanceof multer.MulterError && error.code === "LIMIT_FILE_SIZE") {
      return res.status(413).json({ error: "Property photos must be 5 MB or smaller." });
    }
    if (error.message === "Upload a JPG, PNG, or WebP image.") {
      return res.status(400).json({ error: error.message });
    }
    next(error);
  });
}

function imageFileExtension(buffer) {
  if (buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) return ".jpg";
  if (buffer.length >= 8 && buffer.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return ".png";
  if (buffer.length >= 12 && buffer.toString("ascii", 0, 4) === "RIFF" && buffer.toString("ascii", 8, 12) === "WEBP") return ".webp";
  return null;
}

function uploadedImagePath(image) {
  if (typeof image !== "string" || !/^\/uploads\/[a-f0-9-]+\.(jpg|png|webp)$/i.test(image)) return null;
  return path.join(uploadDir, path.basename(image));
}

function createSession(user) {
  const token = crypto.randomBytes(32).toString("hex");
  const statement = db.prepare("INSERT INTO sessions (token,user_id,created_at) VALUES (?,?,?)");
  statement.run([token, user.id, new Date().toISOString()]);
  statement.free();
  persist();
  return { ...user, token };
}

app.post("/api/auth/login", (req, res) => {
  const email = String(req.body.email || "").trim().toLowerCase();
  const password = String(req.body.password || "");
  if (!email || !password) return res.status(400).json({ error: "Email and password are required." });

  const statement = db.prepare("SELECT id,name,email,password_hash,role FROM users WHERE LOWER(email) = ?");
  statement.bind([email]);
  const user = rows(statement)[0];
  if (!user || !verifyPassword(password, user.password_hash)) {
    return res.status(401).json({ error: "Invalid email or password." });
  }
  if (!user.password_hash.startsWith("scrypt$")) {
    const upgradedHash = hashPassword(password);
    db.run("UPDATE users SET password_hash = ? WHERE id = ?", [upgradedHash, user.id]);
    persist();
  }
  res.json(createSession({ id: user.id, name: user.name, email: user.email, role: user.role }));
});

app.post("/api/auth/register", (req, res) => {
  const name = String(req.body.name || "").trim();
  const email = String(req.body.email || "").trim().toLowerCase();
  const password = String(req.body.password || "");
  if (!name || !email || password.length < 6) {
    return res.status(400).json({ error: "Name, email, and a password of at least 6 characters are required." });
  }

  const exists = db.prepare("SELECT id FROM users WHERE LOWER(email) = ?");
  exists.bind([email]);
  if (rows(exists)[0]) return res.status(409).json({ error: "An account already exists for this email." });

  const statement = db.prepare("INSERT INTO users (name,email,password_hash,role,created_at) VALUES (?,?,?,?,?)");
  statement.run([name, email, hashPassword(password), "user", new Date().toISOString()]);
  statement.free();
  persist();
  const id = db.exec("SELECT last_insert_rowid() AS id")[0].values[0][0];
  res.status(201).json(createSession({ id, name, email, role: "user" }));
});

app.put("/api/account", (req, res) => {
  const user = getUser(req);
  if (!user) return res.status(401).json({ error: "Authentication required." });

  const currentPassword = String(req.body.current_password || "");
  const accountStatement = db.prepare("SELECT password_hash FROM users WHERE id = ?");
  accountStatement.bind([user.id]);
  const account = rows(accountStatement)[0];
  if (!account || !currentPassword || !verifyPassword(currentPassword, account.password_hash)) {
    return res.status(403).json({ error: "Enter your current password to update account details." });
  }

  const name = String(req.body.name ?? user.name).trim();
  const email = String(req.body.email ?? user.email).trim().toLowerCase();
  const newPassword = String(req.body.new_password || "");
  if (!name || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return res.status(400).json({ error: "Enter a name and a valid email address." });
  }
  if (newPassword && newPassword.length < 6) {
    return res.status(400).json({ error: "The new password must be at least 6 characters." });
  }

  const emailStatement = db.prepare("SELECT id FROM users WHERE LOWER(email) = ? AND id <> ?");
  emailStatement.bind([email, user.id]);
  if (rows(emailStatement)[0]) return res.status(409).json({ error: "That email address is already in use." });

  const passwordHash = newPassword
    ? hashPassword(newPassword)
    : account.password_hash.startsWith("scrypt$") ? account.password_hash : hashPassword(currentPassword);
  db.run("UPDATE users SET name = ?, email = ?, password_hash = ? WHERE id = ?", [name, email, passwordHash, user.id]);
  if (newPassword) {
    const token = req.header("Authorization")?.replace(/^Bearer\s+/i, "");
    db.run("DELETE FROM sessions WHERE user_id = ? AND token <> ?", [user.id, token]);
  }
  persist();
  res.json({ id: user.id, name, email, role: user.role });
});

app.delete("/api/account", (req, res, next) => {
  const user = getUser(req);
  if (!user) return res.status(401).json({ error: "Authentication required." });

  const password = String(req.body.password || "");
  const passwordStatement = db.prepare("SELECT password_hash FROM users WHERE id = ?");
  passwordStatement.bind([user.id]);
  const account = rows(passwordStatement)[0];
  if (!account || !password || !verifyPassword(password, account.password_hash)) {
    return res.status(403).json({ error: "Enter your current password to delete this account." });
  }

  let replacementAdminId = null;
  if (user.role === "admin") {
    const adminCount = db.exec("SELECT COUNT(*) AS count FROM users WHERE role = 'admin'")[0]?.values[0][0] || 0;
    if (adminCount <= 1) return res.status(409).json({ error: "The last administrator account cannot be deleted." });
    const replacementAdmin = db.prepare("SELECT id FROM users WHERE role = 'admin' AND id <> ? ORDER BY id LIMIT 1");
    replacementAdmin.bind([user.id]);
    replacementAdminId = rows(replacementAdmin)[0]?.id;
    if (!replacementAdminId) return res.status(409).json({ error: "Another administrator is required before deleting this account." });
  }

  const ownedProperties = db.prepare("SELECT image FROM properties WHERE owner_id = ?");
  ownedProperties.bind([user.id]);
  const ownedImageRows = rows(ownedProperties);
  const ownedImagePaths = user.role === "user"
    ? ownedImageRows.map(property => uploadedImagePath(property.image)).filter(Boolean)
    : [];

  let transactionStarted = false;
  try {
    db.run("BEGIN TRANSACTION");
    transactionStarted = true;
    if (user.role === "user") {
      db.run("DELETE FROM appointments WHERE client_id = ? OR property_id IN (SELECT id FROM properties WHERE owner_id = ?)", [user.id, user.id]);
      db.run("DELETE FROM enquiries WHERE user_id = ? OR property_id IN (SELECT id FROM properties WHERE owner_id = ?)", [user.id, user.id]);
      db.run("DELETE FROM properties WHERE owner_id = ?", [user.id]);
    } else {
      db.run("UPDATE properties SET owner_id = ? WHERE owner_id = ?", [replacementAdminId, user.id]);
      db.run("DELETE FROM appointments WHERE client_id = ?", [user.id]);
      db.run("DELETE FROM enquiries WHERE user_id = ?", [user.id]);
    }
    db.run("DELETE FROM sessions WHERE user_id = ?", [user.id]);
    db.run("DELETE FROM users WHERE id = ?", [user.id]);
    db.run("COMMIT");
    transactionStarted = false;
  } catch (error) {
    if (transactionStarted) db.run("ROLLBACK");
    return next(error);
  }

  persist();
  for (const imagePath of ownedImagePaths) {
    if (fs.existsSync(imagePath)) fs.unlinkSync(imagePath);
  }
  res.status(204).end();
});

app.get("/api/users", (req, res) => {
  const user = getUser(req);
  if (!user) return res.status(401).json({ error: "Authentication required." });
  if (user.role !== "admin") return res.status(403).json({ error: "Administrator access required." });
  const statement = db.prepare("SELECT id,name,email,role,created_at FROM users WHERE role = 'user' ORDER BY id DESC");
  res.json(rows(statement));
});

app.get("/api/enquiries", (req, res) => {
  const user = getUser(req);
  if (!user) return res.status(401).json({ error: "Authentication required." });
  if (user.role !== "admin") return res.status(403).json({ error: "Administrator access required." });
  const statement = db.prepare(`
    SELECT enquiries.id,enquiries.message,enquiries.created_at,enquiries.status,
      users.name AS user_name,users.email AS user_email,
      properties.name AS property_name,properties.location AS property_location
    FROM enquiries
    JOIN users ON users.id = enquiries.user_id
    JOIN properties ON properties.id = enquiries.property_id
    ORDER BY enquiries.id DESC
  `);
  res.json(rows(statement));
});

app.get("/api/clients", (req, res) => {
  const user = getUser(req);
  if (!user) return res.status(401).json({ error: "Authentication required." });
  if (user.role !== "admin") return res.status(403).json({ error: "Administrator access required." });
  const statement = db.prepare(`
    SELECT users.id,users.name,users.email,users.created_at,
      COUNT(enquiries.id) AS enquiry_count,
      MAX(enquiries.created_at) AS latest_enquiry_at,
      GROUP_CONCAT(DISTINCT properties.name) AS interested_properties
    FROM users
    LEFT JOIN enquiries ON enquiries.user_id = users.id
    LEFT JOIN properties ON properties.id = enquiries.property_id
    WHERE users.role = 'user'
    GROUP BY users.id
    ORDER BY users.id DESC
  `);
  res.json(rows(statement));
});

app.get("/api/appointments", (req, res) => {
  const user = getUser(req);
  if (!user) return res.status(401).json({ error: "Authentication required." });
  if (user.role !== "admin") return res.status(403).json({ error: "Administrator access required." });
  const statement = db.prepare(`
    SELECT appointments.id,appointments.client_id,appointments.property_id,
      appointments.scheduled_at,appointments.status,appointments.notes,
      users.name AS client_name,users.email AS client_email,
      properties.name AS property_name,properties.location AS property_location
    FROM appointments
    JOIN users ON users.id = appointments.client_id
    JOIN properties ON properties.id = appointments.property_id
    ORDER BY appointments.scheduled_at ASC,appointments.id ASC
  `);
  res.json(rows(statement));
});

app.post("/api/appointments", (req, res) => {
  const user = getUser(req);
  if (!user) return res.status(401).json({ error: "Authentication required." });
  if (user.role !== "admin") return res.status(403).json({ error: "Administrator access required." });

  const clientId = Number(req.body.client_id);
  const propertyId = Number(req.body.property_id);
  const scheduledAt = String(req.body.scheduled_at || "").trim();
  const notes = String(req.body.notes || "").trim();
  if (!Number.isInteger(clientId) || !Number.isInteger(propertyId) || !scheduledAt || Number.isNaN(Date.parse(scheduledAt))) {
    return res.status(400).json({ error: "Choose a client, property, and valid appointment date and time." });
  }
  const client = db.prepare("SELECT id FROM users WHERE id = ? AND role = 'user'");
  client.bind([clientId]);
  if (!rows(client)[0]) return res.status(400).json({ error: "Choose a registered user as the client." });
  if (!dbToObject(propertyId)) return res.status(400).json({ error: "Choose an existing property." });

  const statement = db.prepare("INSERT INTO appointments (client_id,property_id,scheduled_at,status,notes,created_at) VALUES (?,?,?,'Scheduled',?,?)");
  statement.run([clientId, propertyId, scheduledAt, notes || null, new Date().toISOString()]);
  statement.free();
  persist();
  res.status(201).json({ message: "Appointment scheduled." });
});

app.patch("/api/appointments/:id", (req, res) => {
  const user = getUser(req);
  if (!user) return res.status(401).json({ error: "Authentication required." });
  if (user.role !== "admin") return res.status(403).json({ error: "Administrator access required." });

  const id = Number(req.params.id);
  const status = String(req.body.status || "");
  if (!Number.isInteger(id) || !["Scheduled", "Completed", "Cancelled"].includes(status)) {
    return res.status(400).json({ error: "Choose a valid appointment status." });
  }
  const existing = db.prepare("SELECT id FROM appointments WHERE id = ?");
  existing.bind([id]);
  if (!rows(existing)[0]) return res.status(404).json({ error: "Appointment not found." });

  db.run("UPDATE appointments SET status = ? WHERE id = ?", [status, id]);
  persist();
  res.json({ message: "Appointment status updated." });
});

app.post("/api/auth/logout", (req, res) => {
  const token = req.header("Authorization")?.replace(/^Bearer\s+/i, "");
  if (token) {
    db.run("DELETE FROM sessions WHERE token = ?", [token]);
    persist();
  }
  res.status(204).end();
});

app.get("/api/properties", (req, res) => {
  const search = String(req.query.search || "").trim();
  const status = String(req.query.status || "All");
  const sort = String(req.query.sort || "newest");
  const user = getUser(req);
  if (!user) return res.status(401).json({ error: "Authentication required." });

  let sql = "SELECT properties.*, COALESCE(properties.contact_name, users.name) AS listed_by_name FROM properties LEFT JOIN users ON users.id = properties.owner_id WHERE 1=1";
  const params = [];
  if (user.role === "user") {
    const adminId = db.exec("SELECT id FROM users WHERE role = 'admin' ORDER BY id LIMIT 1")[0]?.values[0][0];
    sql += " AND (owner_id = ? OR owner_id = ?)";
    params.push(user.id, adminId);
  }
  if (search) {
    sql += " AND (LOWER(properties.name) LIKE ? OR LOWER(properties.location) LIKE ? OR LOWER(properties.type) LIKE ?)";
    const term = `%${search.toLowerCase()}%`;
    params.push(term, term, term);
  }
  if (status !== "All") {
    sql += " AND properties.status = ?";
    params.push(status);
  }
  sql += sort === "price-high" ? " ORDER BY price DESC" : sort === "price-low" ? " ORDER BY price ASC" : " ORDER BY id DESC";

  const statement = db.prepare(sql);
  statement.bind(params);
  res.json(rows(statement));
});

app.post("/api/properties", parsePropertyImage, async (req, res, next) => {
  const { name, location, price, type, status, beds, baths, image: imageUrl, currency, contact_phone, description } = req.body;
  const user = req.authenticatedUser;
  if (!name || !location || !price || !type || !status) {
    return res.status(400).json({ error: "Name, location, price, type, and status are required." });
  }
  let image = imageUrl || null;
  if (req.file) {
    const extension = imageFileExtension(req.file.buffer);
    if (!extension) return res.status(400).json({ error: "The selected file is not a valid JPG, PNG, or WebP image." });
    const filename = `${crypto.randomUUID()}${extension}`;
    try {
      await fs.promises.writeFile(path.join(uploadDir, filename), req.file.buffer, { flag: "wx" });
    } catch (error) {
      return next(error);
    }
    image = `/uploads/${filename}`;
  }
  const statement = db.prepare("INSERT INTO properties (name,location,price,type,status,beds,baths,image,updated,owner_id,currency,contact_phone,description) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)");
  statement.run([name.trim(), location.trim(), Number(price), type, status, Number(beds || 0), Number(baths || 0), image || null, "Just now", user.id, currency || "USD", contact_phone || null, description || null]);
  statement.free();
  persist();
  const id = db.exec("SELECT last_insert_rowid() AS id")[0].values[0][0];
  const result = db.prepare("SELECT * FROM properties WHERE id = ?");
  result.bind([id]);
  res.status(201).json(rows(result)[0]);
});

app.put("/api/properties/:id", (req, res) => {
  const id = Number(req.params.id);
  const user = getUser(req);
  if (!user) return res.status(401).json({ error: "Authentication required." });
  const { name, location, price, type, status, beds, baths, image, currency, contact_phone, description } = req.body;
  const existing = db.prepare("SELECT * FROM properties WHERE id = ?");
  existing.bind([id]);
  const found = rows(existing)[0];
  if (!found) return res.status(404).json({ error: "Property not found." });
  if (user.role !== "admin" && found.owner_id !== user.id) {
    return res.status(403).json({ error: "You can only manage your own properties." });
  }

  const statement = db.prepare("UPDATE properties SET name=?,location=?,price=?,type=?,status=?,beds=?,baths=?,image=?,updated=?,currency=?,contact_phone=?,description=? WHERE id=?");
  statement.run([name ?? found.name, location ?? found.location, Number(price ?? found.price), type ?? found.type, status ?? found.status, Number(beds ?? found.beds), Number(baths ?? found.baths), image ?? found.image, "Just now", currency ?? found.currency, contact_phone ?? found.contact_phone, description ?? found.description, id]);
  statement.free();
  persist();
  res.json(dbToObject(id));
});

app.delete("/api/properties/:id", (req, res) => {
  const id = Number(req.params.id);
  const user = getUser(req);
  if (!user) return res.status(401).json({ error: "Authentication required." });
  const existing = db.prepare("SELECT owner_id,image FROM properties WHERE id = ?");
  existing.bind([id]);
  const found = rows(existing)[0];
  if (!found) return res.status(404).json({ error: "Property not found." });
  if (user.role !== "admin" && found.owner_id !== user.id) {
    return res.status(403).json({ error: "You can only manage your own properties." });
  }
  const appointment = db.prepare("SELECT id FROM appointments WHERE property_id = ? LIMIT 1");
  appointment.bind([id]);
  if (rows(appointment)[0]) {
    return res.status(409).json({ error: "This property has appointments. Cancel or complete them before deleting it." });
  }
  const imagePath = uploadedImagePath(found.image);
  if (imagePath && fs.existsSync(imagePath)) fs.unlinkSync(imagePath);
  db.run("DELETE FROM properties WHERE id = ?", [id]);
  persist();
  res.status(204).end();
});

app.post("/api/properties/:id/enquiries", (req, res) => {
  const user = getUser(req);
  if (!user) return res.status(401).json({ error: "Authentication required." });
  const id = Number(req.params.id);
  const message = String(req.body.message || "").trim();
  if (!message || message.length > 5000) {
    return res.status(400).json({ error: "Enter an enquiry message of up to 5,000 characters." });
  }
  const property = dbToObject(id);
  if (!property) return res.status(404).json({ error: "Property not found." });
  const adminId = db.exec("SELECT id FROM users WHERE role = 'admin' ORDER BY id LIMIT 1")[0]?.values[0][0];
  if (user.role === "user" && property.owner_id !== user.id && property.owner_id !== adminId) {
    return res.status(404).json({ error: "Property not found." });
  }

  const statement = db.prepare("INSERT INTO enquiries (property_id,user_id,message,created_at) VALUES (?,?,?,?)");
  statement.run([id, user.id, message, new Date().toISOString()]);
  statement.free();
  persist();
  res.status(201).json({ message: "Enquiry sent." });
});

function dbToObject(id) {
  const statement = db.prepare("SELECT * FROM properties WHERE id = ?");
  statement.bind([id]);
  return rows(statement)[0];
}

const distPath = path.join(__dirname, "..", "dist");
app.use("/uploads", express.static(uploadDir));
if (fs.existsSync(distPath)) app.use(express.static(distPath));

app.listen(port, () => console.log(`Estately API running at http://127.0.0.1:${port}`));
