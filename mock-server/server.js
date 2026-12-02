#!/usr/bin/env node
/**
 * Kampar — servidor de desenvolvimento local
 * ---------------------------------------------
 * Serve o frontend estático e uma API mock em memória, com os mesmos
 * endpoints e formatos de resposta que o site espera. Sem dependências:
 *
 *     node mock-server/server.js
 *
 * Depois abre: http://127.0.0.1:8787
 *
 * Contas de demonstração:
 *   Utilizador: 841234567 / 12345678
 *   Admin:      admin@kampar.co.mz / admin123
 *
 * Os dados vivem em memória: reiniciar o servidor repõe tudo.
 */

const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");

const PORT = Number(process.env.PORT || 8787);
const HOST = process.env.HOST || "0.0.0.0";
const ROOT = path.resolve(__dirname, "..");
const DAY = 24 * 60 * 60 * 1000;

// ---------------------------------------------------------------------------
// Utilidades
// ---------------------------------------------------------------------------
const uid = (prefix) => `${prefix}_${crypto.randomUUID().slice(0, 8)}`;
const round2 = (n) => Math.round((Number(n) + Number.EPSILON) * 100) / 100;
const nowISO = () => new Date().toISOString();
const daysAgo = (n) => new Date(Date.now() - n * DAY).toISOString();
const daysAhead = (n) => new Date(Date.now() + n * DAY).toISOString();
const todayKey = () => new Date().toISOString().slice(0, 10);

function normalizePhone(input) {
  let digits = String(input || "").replace(/\D/g, "");
  if (digits.length === 10 && digits.startsWith("0")) digits = digits.slice(1);
  if (digits.length === 9) digits = "258" + digits;
  return digits;
}

function displayPhone(phone) {
  return phone.startsWith("258") && phone.length === 12 ? phone.slice(3) : phone;
}

// ---------------------------------------------------------------------------
// Base de dados em memória (seed)
// ---------------------------------------------------------------------------
const db = {
  users: [],
  wallets: {},
  accounts: {},
  products: [],
  investments: [],
  transactions: [],
  deposits: [],
  withdrawals: [],
  referrals: [],
  logs: [],
  settings: {},
  bonus: {},
  resetCodes: new Map(),
};

const admins = [
  {
    id: "adm_demo01",
    name: "Admin Kampar",
    email: "admin@kampar.co.mz",
    password: "admin123",
    role: "ADMIN",
  },
  {
    id: "adm_demo02",
    name: "Suporte Kampar",
    email: "suporte@kampar.co.mz",
    password: "suporte123",
    role: "SUPPORT",
  },
];

const DEFAULT_SETTINGS = {
  min_deposit: "300",
  min_withdrawal: "100",
  withdrawal_fee: "10",
  daily_bonus: "5",
  referral_bonus: "50",
  max_daily_withdrawal: "50000",
  payment_account_mpesa: "841234567",
  payment_name_mpesa: "Kampar Demo",
  payment_account_emola: "861234567",
  payment_name_emola: "Kampar Demo",
  deposit_enabled: "true",
  withdrawal_enabled: "true",
  maintenance_mode: "false",
  theme_mode: "free",
  theme_default: "white",
};

function addUser({ id, name, phone, password, referralCode, status = "ACTIVE", balance = 0, createdAt }) {
  const userId = id || uid("usr");
  db.users.push({
    id: userId,
    name,
    phone_number: phone,
    password,
    referral_code: referralCode,
    role: "USER",
    status,
    created_at: createdAt || nowISO(),
  });
  db.wallets[userId] = { user_id: userId, balance: round2(balance), updated_at: nowISO() };
  return userId;
}

function seed() {
  Object.assign(db.settings, DEFAULT_SETTINGS);

  const demoId = addUser({
    id: "usr_demo0001",
    name: "Conta Demo",
    phone: "258841234567",
    password: "12345678",
    referralCode: "KAMDEMO1",
    balance: 14750.75,
    createdAt: daysAgo(35),
  });
  const anaId = addUser({
    id: "usr_ana00002",
    name: "Ana Silva",
    phone: "258851112233",
    password: "12345678",
    referralCode: "ANA2026",
    balance: 8420.5,
    createdAt: daysAgo(30),
  });
  const carlosId = addUser({
    id: "usr_carlos03",
    name: "Carlos Mabuza",
    phone: "258862223344",
    password: "12345678",
    referralCode: "CARLOS7",
    balance: 2450,
    createdAt: daysAgo(22),
  });
  addUser({
    id: "usr_beatriz04",
    name: "Beatriz Nhaca",
    phone: "258833334455",
    password: "12345678",
    referralCode: "BEA2026",
    status: "BLOCKED",
    balance: 0,
    createdAt: daysAgo(14),
  });
  const joaoId = addUser({
    id: "usr_joao0005",
    name: "João Tembe",
    phone: "258874445566",
    password: "12345678",
    referralCode: "JOAO2026",
    balance: 15600,
    createdAt: daysAgo(9),
  });

  db.accounts[demoId] = {
    user_id: demoId,
    user_name: "Conta Demo",
    account_name: "Conta Demo",
    account_number: "841234567",
    bank_code: "MZ0001",
    updated_at: daysAgo(30),
  };
  db.accounts[anaId] = {
    user_id: anaId,
    user_name: "Ana Silva",
    account_name: "Ana Silva",
    account_number: "851112233",
    bank_code: "MZ0002",
    updated_at: daysAgo(20),
  };

  db.products = [
    {
      id: "prd_solar090",
      name: "Plano Solar 90",
      description: "Energia solar residencial com retorno diário garantido durante 90 dias.",
      price: 3000,
      daily_profit: 55,
      duration_days: 90,
      total_profit: 4950,
      sort_order: 1,
      image_url: "",
      status: "ACTIVE",
      created_at: daysAgo(30),
    },
    {
      id: "prd_basic045",
      name: "Plano Básico 45",
      description: "Entrada ideal para começar a investir com risco reduzido.",
      price: 750,
      daily_profit: 18,
      duration_days: 45,
      total_profit: 810,
      sort_order: 2,
      image_url: "",
      status: "ACTIVE",
      created_at: daysAgo(30),
    },
    {
      id: "prd_exec060",
      name: "Plano Executivo 60",
      description: "Carteira de alto rendimento para investidores experientes.",
      price: 15000,
      daily_profit: 320,
      duration_days: 60,
      total_profit: 19200,
      sort_order: 3,
      image_url: "",
      status: "ACTIVE",
      created_at: daysAgo(28),
    },
    {
      id: "prd_turbo030",
      name: "Plano Turbo 30",
      description: "Novo plano em preparação. Disponível em breve.",
      price: 5000,
      daily_profit: 120,
      duration_days: 30,
      total_profit: 3600,
      sort_order: 4,
      image_url: "",
      status: "COMING_SOON",
      created_at: daysAgo(10),
    },
  ];

  db.investments = [
    {
      id: "inv_demo0001",
      user_id: demoId,
      product_id: "prd_solar090",
      product_name: "Plano Solar 90",
      amount: 3000,
      daily_profit: 55,
      total_profit: 4950,
      start_date: daysAgo(20),
      end_date: daysAhead(70),
      status: "ACTIVE",
      total_received: 0,
      created_at: daysAgo(20),
    },
    {
      id: "inv_demo0002",
      user_id: demoId,
      product_id: "prd_basic045",
      product_name: "Plano Básico 45",
      amount: 750,
      daily_profit: 18,
      total_profit: 810,
      start_date: daysAgo(60),
      end_date: daysAgo(15),
      status: "COMPLETED",
      total_received: 810,
      created_at: daysAgo(60),
    },
    {
      id: "inv_demo0003",
      user_id: demoId,
      product_id: "prd_basic045",
      product_name: "Plano Básico 45",
      amount: 750,
      daily_profit: 18,
      total_profit: 810,
      start_date: daysAgo(50),
      end_date: daysAgo(5),
      status: "ACTIVE",
      total_received: 0,
      created_at: daysAgo(50),
    },
    {
      id: "inv_ana00001",
      user_id: anaId,
      product_id: "prd_solar090",
      product_name: "Plano Solar 90",
      amount: 3000,
      daily_profit: 55,
      total_profit: 4950,
      start_date: daysAgo(12),
      end_date: daysAhead(78),
      status: "ACTIVE",
      total_received: 0,
      created_at: daysAgo(12),
    },
  ];

  // Extrato do utilizador demo — saldo final 14.750,75 MZN
  let running = 0;
  const seedTx = (userId, type, amount, status, description, createdAt) => {
    const before = round2(running);
    running = round2(running + amount);
    db.transactions.push({
      id: uid("tx"),
      user_id: userId,
      type,
      amount: round2(amount),
      balance_before: before,
      balance_after: running,
      status,
      description,
      created_at: createdAt,
    });
  };
  seedTx(demoId, "DEPOSIT", 3000, "COMPLETED", "Recarga via M-Pesa", daysAgo(25));
  seedTx(demoId, "INVESTMENT", -3000, "COMPLETED", "Investimento — Plano Solar 90", daysAgo(20));
  seedTx(demoId, "PROFIT", 55, "COMPLETED", "Rendimento diário — Plano Solar 90", daysAgo(18));
  seedTx(demoId, "PROFIT", 810, "COMPLETED", "Rendimento retirado — Plano Básico 45", daysAgo(15));
  seedTx(demoId, "REFERRAL", 50, "COMPLETED", "Bónus de indicação — Ana Silva", daysAgo(12));
  seedTx(demoId, "BONUS", 5, "COMPLETED", "Check-in diário", daysAgo(10));
  seedTx(demoId, "DEPOSIT", 13330.75, "COMPLETED", "Recarga via M-Pesa", daysAgo(5));
  seedTx(demoId, "PROFIT", 1000, "COMPLETED", "Rendimento acumulado", daysAgo(2));
  seedTx(demoId, "WITHDRAWAL", -500, "PENDING", "Pedido de levantamento", daysAgo(1));

  db.deposits = [
    {
      id: "dep_demo0001",
      user_id: demoId,
      amount: 13330.75,
      method: "MPESA",
      confirmation_text: "TxID: MP260127.1234.A56789\nValor: 13 330,75 MZN",
      notes: "TxID: MP260127.1234.A56789\nValor: 13 330,75 MZN",
      status: "PAID",
      created_at: daysAgo(5),
      processed_at: daysAgo(5),
    },
    {
      id: "dep_ana00001",
      user_id: anaId,
      amount: 5000,
      method: "EMOLA",
      confirmation_text: "TxID: EM260117.0855.K22110",
      notes: "TxID: EM260117.0855.K22110",
      status: "PAID",
      created_at: daysAgo(15),
      processed_at: daysAgo(15),
    },
    {
      id: "dep_carlos01",
      user_id: carlosId,
      amount: 1000,
      method: "MPESA",
      confirmation_text: "TxID: MP260201.0912.B11223",
      notes: "TxID: MP260201.0912.B11223",
      status: "PENDING",
      created_at: daysAgo(1),
      processed_at: null,
    },
    {
      id: "dep_demo0002",
      user_id: demoId,
      amount: 2000,
      method: "MPESA",
      confirmation_text: "TxID: MP260202.1430.C99887",
      notes: "TxID: MP260202.1430.C99887",
      status: "PENDING",
      created_at: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString(),
      processed_at: null,
    },
  ];

  db.withdrawals = [
    {
      id: "wd_demo0001",
      user_id: demoId,
      amount: 500,
      fee: 50,
      total: 450,
      bank_code: "MZ0001",
      bank_name: "M-Pesa",
      account_number: "841234567",
      bank_account: "841234567",
      status: "PENDING",
      rejection_reason: null,
      created_at: daysAgo(1),
      processed_at: null,
    },
    {
      id: "wd_demo0002",
      user_id: demoId,
      amount: 1000,
      fee: 100,
      total: 900,
      bank_code: "MZ0001",
      bank_name: "M-Pesa",
      account_number: "841234567",
      bank_account: "841234567",
      status: "PAID",
      rejection_reason: null,
      created_at: daysAgo(10),
      processed_at: daysAgo(9),
    },
    {
      id: "wd_ana00001",
      user_id: anaId,
      amount: 300,
      fee: 30,
      total: 270,
      bank_code: "MZ0002",
      bank_name: "e-Mola",
      account_number: "851112233",
      bank_account: "851112233",
      status: "REJECTED",
      rejection_reason: "Dados bancários incorretos",
      created_at: daysAgo(3),
      processed_at: daysAgo(2),
    },
  ];

  db.referrals = [
    {
      id: "ref_demo0001",
      referrer_id: demoId,
      referred_id: anaId,
      referred_name: "Ana Silva",
      status: "PAID",
      bonus_amount: 50,
      created_at: daysAgo(30),
      paid_at: daysAgo(29),
    },
    {
      id: "ref_demo0002",
      referrer_id: demoId,
      referred_id: joaoId,
      referred_name: "João Tembe",
      status: "PENDING",
      bonus_amount: 50,
      created_at: daysAgo(2),
      paid_at: null,
    },
  ];

  db.bonus[demoId] = { last_checkin: null, streak: 4 };

  const logSeed = [
    ["ADMIN_LOGIN", "Admin Kampar", "Login no painel administrativo", daysAgo(2), "127.0.0.1", "Local"],
    ["PRODUCT_CREATED", "Admin Kampar", "Produto criado: Plano Executivo 60", daysAgo(3), "127.0.0.1", "Local"],
    ["DEPOSIT_APPROVED", "Admin Kampar", "Recarga aprovada para Ana Silva (MZN 5.000,00)", daysAgo(4), "127.0.0.1", "Local"],
    ["WITHDRAWAL_REJECTED", "Admin Kampar", "Saque rejeitado para Ana Silva (MZN 300,00)", daysAgo(2), "127.0.0.1", "Local"],
    ["USER_BLOCKED", "Admin Kampar", "Utilizador bloqueado: Beatriz Nhaca", daysAgo(6), "127.0.0.1", "Local"],
    ["SETTINGS_UPDATED", "Admin Kampar", "Configurações financeiras atualizadas", daysAgo(7), "127.0.0.1", "Local"],
  ];
  for (const [action, admin_name, details, created_at, ip_address, country] of logSeed) {
    db.logs.push({
      id: uid("log"),
      action,
      admin_name,
      details,
      created_at,
      ip_address,
      country,
      city: "Local",
      device_info: "Servidor local",
      target_type: "Sistema",
    });
  }
}

seed();

// ---------------------------------------------------------------------------
// Sessões e helpers HTTP
// ---------------------------------------------------------------------------
const sessions = new Map(); // token -> { userId } | { adminId }

function parseCookies(req) {
  const header = req.headers.cookie || "";
  const out = {};
  for (const part of header.split(";")) {
    const i = part.indexOf("=");
    if (i === -1) continue;
    out[part.slice(0, i).trim()] = decodeURIComponent(part.slice(i + 1).trim());
  }
  return out;
}

function getSessionUser(req) {
  const token = parseCookies(req).kampar_session;
  const session = token && sessions.get(token);
  if (!session || !session.userId) return null;
  return db.users.find((u) => u.id === session.userId) || null;
}

function getSessionAdmin(req) {
  const token = parseCookies(req).kampar_admin;
  const session = token && sessions.get(token);
  if (!session || !session.adminId) return null;
  return admins.find((a) => a.id === session.adminId) || null;
}

function setCookie(res, name, value, maxAge = 7 * 24 * 60 * 60) {
  res.setHeader("Set-Cookie", `${name}=${value}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}`);
}

function sendJSON(req, res, status, payload) {
  const origin = req.headers.origin;
  const headers = {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
  };
  if (origin) {
    headers["Access-Control-Allow-Origin"] = origin;
    headers["Access-Control-Allow-Credentials"] = "true";
    headers["Vary"] = "Origin";
  }
  res.writeHead(status, headers);
  res.end(JSON.stringify(payload));
}

function sendError(req, res, status, message) {
  sendJSON(req, res, status, { ok: false, error: message });
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let raw = "";
    let size = 0;
    req.on("data", (chunk) => {
      size += chunk.length;
      if (size > 10 * 1024 * 1024) {
        reject(new Error("Pedido demasiado grande"));
        req.destroy();
        return;
      }
      raw += chunk;
    });
    req.on("end", () => {
      if (!raw) return resolve({});
      try {
        resolve(JSON.parse(raw));
      } catch {
        reject(new Error("JSON inválido"));
      }
    });
    req.on("error", reject);
  });
}

const walletOf = (userId) => {
  if (!db.wallets[userId]) {
    db.wallets[userId] = { user_id: userId, balance: 0, updated_at: nowISO() };
  }
  return db.wallets[userId];
};

const userById = (id) => db.users.find((u) => u.id === id);
const publicUser = (u) => ({
  id: u.id,
  name: u.name,
  phone_number: u.phone_number,
  referral_code: u.referral_code,
  role: u.role,
  status: u.status,
  created_at: u.created_at,
});

function addTransaction(userId, type, amount, status, description, createdAt) {
  const wallet = walletOf(userId);
  const before = round2(wallet.balance);
  wallet.balance = round2(wallet.balance + Number(amount));
  wallet.updated_at = nowISO();
  const tx = {
    id: uid("tx"),
    user_id: userId,
    type,
    amount: round2(amount),
    balance_before: before,
    balance_after: wallet.balance,
    status,
    description,
    created_at: createdAt || nowISO(),
  };
  db.transactions.push(tx);
  return tx;
}

function addLog(action, adminName, details) {
  db.logs.unshift({
    id: uid("log"),
    action,
    admin_name: adminName || "Sistema",
    details,
    created_at: nowISO(),
    ip_address: "127.0.0.1",
    country: "Local",
    city: "Local",
    device_info: "Servidor local",
    target_type: "Sistema",
  });
}

const getUserWithBalance = (u) => ({ ...publicUser(u), balance: round2(walletOf(u.id).balance) });

function withdrawalRow(w) {
  const user = userById(w.user_id);
  return { ...w, user_name: user?.name || "Desconhecido", phone_number: user?.phone_number || "" };
}

function depositRow(d) {
  const user = userById(d.user_id);
  return {
    ...d,
    user_name: user?.name || "Desconhecido",
    user_phone: user?.phone_number || "",
  };
}

// ---------------------------------------------------------------------------
// Rotas da API
// ---------------------------------------------------------------------------
async function handleApi(req, res, url) {
  const { pathname } = url;
  const method = req.method;

  // ---- Autenticação do utilizador -----------------------------------------
  if (pathname === "/auth/login" && method === "POST") {
    const body = await readBody(req);
    const phone = normalizePhone(body.phone);
    const user = db.users.find((u) => u.phone_number === phone);
    if (!user || user.password !== String(body.password || "")) {
      return sendJSON(req, res, 401, { ok: false, error: "Telefone ou palavra-passe incorretos" });
    }
    if (user.status === "BLOCKED") {
      return sendJSON(req, res, 403, { ok: false, error: "Conta bloqueada. Contacta o suporte." });
    }
    const token = crypto.randomUUID();
    sessions.set(token, { userId: user.id });
    setCookie(res, "kampar_session", token);
    return sendJSON(req, res, 200, { ok: true, user: publicUser(user) });
  }

  if (pathname === "/auth/register" && method === "POST") {
    const body = await readBody(req);
    const name = String(body.name || "").trim();
    const phone = normalizePhone(body.phone);
    const password = String(body.password || "");
    if (name.length < 2) return sendJSON(req, res, 400, { ok: false, error: "Nome inválido" });
    if (phone.length !== 12) return sendJSON(req, res, 400, { ok: false, error: "Número de telemóvel inválido" });
    if (password.length < 8) return sendJSON(req, res, 400, { ok: false, error: "A palavra-passe deve ter pelo menos 8 caracteres" });
    if (db.users.some((u) => u.phone_number === phone)) {
      return sendJSON(req, res, 409, { ok: false, error: "Já existe uma conta com este número" });
    }
    const referralCode = `KAM${crypto.randomUUID().slice(0, 5).toUpperCase()}`;
    const userId = addUser({ name, phone, password, referralCode, balance: 0 });
    const referrerCode = String(body.referral_code || "").toUpperCase().trim();
    if (referrerCode) {
      const referrer = db.users.find((u) => u.referral_code === referrerCode && u.id !== userId);
      if (referrer) {
        db.referrals.push({
          id: uid("ref"),
          referrer_id: referrer.id,
          referred_id: userId,
          referred_name: name,
          status: "PENDING",
          bonus_amount: Number(db.settings.referral_bonus || 0),
          created_at: nowISO(),
          paid_at: null,
        });
        addLog("REFERRAL_REGISTERED", referrer.name, `Novo indicado: ${name}`);
      }
    }
    return sendJSON(req, res, 201, { ok: true, message: "Conta criada com sucesso", user: publicUser(userById(userId)) });
  }

  if (pathname === "/auth/logout" && method === "POST") {
    const token = parseCookies(req).kampar_session;
    if (token) sessions.delete(token);
    setCookie(res, "kampar_session", "", 0);
    return sendJSON(req, res, 200, { ok: true });
  }

  if (pathname === "/auth/me" && method === "GET") {
    const user = getSessionUser(req);
    if (!user) return sendJSON(req, res, 200, { ok: true, authenticated: false });
    return sendJSON(req, res, 200, { ok: true, authenticated: true, user: publicUser(user) });
  }

  if (pathname === "/auth/forgot-password" && method === "POST") {
    const body = await readBody(req);
    const phone = normalizePhone(body.phone);
    const user = db.users.find((u) => u.phone_number === phone);
    const code = "123456";
    db.resetCodes.set(phone, { code, token: null });
    return sendJSON(req, res, 200, {
      ok: true,
      message: user ? "Código enviado" : "Se o número existir, receberás um código",
      debug_code: code,
    });
  }

  if (pathname === "/auth/verify-reset-code" && method === "POST") {
    const body = await readBody(req);
    const phone = normalizePhone(body.phone);
    const entry = db.resetCodes.get(phone);
    if (!entry || String(body.code) !== entry.code) {
      return sendJSON(req, res, 400, { ok: false, error: "Código inválido" });
    }
    entry.token = crypto.randomUUID();
    return sendJSON(req, res, 200, { ok: true, reset_token: entry.token });
  }

  if (pathname === "/auth/reset-password" && method === "POST") {
    const body = await readBody(req);
    const entry = [...db.resetCodes.entries()].find(([, v]) => v.token === body.reset_token);
    if (!entry) return sendJSON(req, res, 400, { ok: false, error: "Pedido inválido ou expirado" });
    const [phone] = entry;
    const user = db.users.find((u) => u.phone_number === phone);
    if (!user) return sendJSON(req, res, 400, { ok: false, error: "Utilizador não encontrado" });
    if (String(body.new_password || "").length < 8) {
      return sendJSON(req, res, 400, { ok: false, error: "A palavra-passe deve ter pelo menos 8 caracteres" });
    }
    user.password = body.new_password;
    db.resetCodes.delete(phone);
    return sendJSON(req, res, 200, { ok: true, message: "Palavra-passe redefinida" });
  }

  // ---- Endpoints públicos --------------------------------------------------
  if (pathname === "/products" && method === "GET") {
    const products = db.products
      .filter((p) => p.status === "ACTIVE")
      .sort((a, b) => (a.sort_order || 0) - (b.sort_order || 0));
    return sendJSON(req, res, 200, { ok: true, products });
  }

  if (pathname === "/settings/theme" && method === "GET") {
    return sendJSON(req, res, 200, {
      ok: true,
      mode: db.settings.theme_mode || "free",
      default: db.settings.theme_default || "white",
    });
  }

  if (pathname === "/settings/theme" && method === "POST") {
    const body = await readBody(req);
    if (body.mode) db.settings.theme_mode = body.mode;
    if (body.default) db.settings.theme_default = body.default;
    return sendJSON(req, res, 200, { ok: true });
  }

  // ---- A partir daqui exige sessão de utilizador ---------------------------
  const requireUser = () => {
    const user = getSessionUser(req);
    if (!user) {
      sendJSON(req, res, 401, { ok: false, error: "Não autenticado" });
      return null;
    }
    return user;
  };

  if (pathname === "/wallet" && method === "GET") {
    const user = requireUser();
    if (!user) return;
    return sendJSON(req, res, 200, { ok: true, wallet: walletOf(user.id) });
  }

  if (pathname === "/transactions" && method === "GET") {
    const user = requireUser();
    if (!user) return;
    const transactions = db.transactions
      .filter((t) => t.user_id === user.id)
      .sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
    return sendJSON(req, res, 200, { ok: true, transactions });
  }

  if (pathname === "/investments" && method === "GET") {
    const user = requireUser();
    if (!user) return;
    const investments = db.investments
      .filter((i) => i.user_id === user.id)
      .sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
    return sendJSON(req, res, 200, { ok: true, investments });
  }

  if (pathname === "/investments/buy" && method === "POST") {
    const user = requireUser();
    if (!user) return;
    const body = await readBody(req);
    const product = db.products.find((p) => p.id === body.product_id);
    if (!product) return sendJSON(req, res, 404, { ok: false, error: "Produto não encontrado" });
    if (product.status !== "ACTIVE") return sendJSON(req, res, 400, { ok: false, error: "Produto indisponível" });
    const wallet = walletOf(user.id);
    if (wallet.balance < product.price) {
      return sendJSON(req, res, 400, { ok: false, error: "Saldo insuficiente" });
    }
    addTransaction(user.id, "INVESTMENT", -product.price, "COMPLETED", `Investimento — ${product.name}`);
    const investment = {
      id: uid("inv"),
      user_id: user.id,
      product_id: product.id,
      product_name: product.name,
      amount: product.price,
      daily_profit: product.daily_profit,
      total_profit: product.total_profit,
      start_date: nowISO(),
      end_date: daysAhead(product.duration_days),
      status: "ACTIVE",
      total_received: 0,
      created_at: nowISO(),
    };
    db.investments.push(investment);
    addLog("INVESTMENT_CREATED", user.name, `Investimento em ${product.name} (MZN ${product.price})`);
    return sendJSON(req, res, 200, { ok: true, message: "Investimento realizado com sucesso", investment });
  }

  if (pathname === "/investments/withdraw" && method === "POST") {
    const user = requireUser();
    if (!user) return;
    const body = await readBody(req);
    const investment = db.investments.find((i) => i.id === body.investment_id && i.user_id === user.id);
    if (!investment) return sendJSON(req, res, 404, { ok: false, error: "Investimento não encontrado" });
    if (investment.status === "COMPLETED") {
      return sendJSON(req, res, 400, { ok: false, error: "Este investimento já foi retirado" });
    }
    if (new Date(investment.end_date) > new Date()) {
      return sendJSON(req, res, 400, { ok: false, error: "O investimento ainda não terminou" });
    }
    investment.status = "COMPLETED";
    investment.total_received = investment.total_profit;
    addTransaction(user.id, "PROFIT", investment.total_profit, "COMPLETED", `Rendimento retirado — ${investment.product_name}`);
    return sendJSON(req, res, 200, { ok: true, message: "Rendimento retirado com sucesso!" });
  }

  if (pathname === "/bonus/status" && method === "GET") {
    const user = requireUser();
    if (!user) return;
    const bonus = db.bonus[user.id] || { last_checkin: null, streak: 0 };
    return sendJSON(req, res, 200, {
      ok: true,
      hasCheckedIn: bonus.last_checkin === todayKey(),
      streak: bonus.streak || 0,
    });
  }

  if (pathname === "/bonus/checkin" && method === "POST") {
    const user = requireUser();
    if (!user) return;
    const bonus = db.bonus[user.id] || { last_checkin: null, streak: 0 };
    if (bonus.last_checkin === todayKey()) {
      return sendJSON(req, res, 400, { ok: false, error: "Já reivindicaste o bónus hoje" });
    }
    bonus.streak = (bonus.streak || 0) + 1;
    bonus.last_checkin = todayKey();
    db.bonus[user.id] = bonus;
    const value = Number(db.settings.daily_bonus || 0);
    addTransaction(user.id, "BONUS", value, "COMPLETED", `Check-in diário (${bonus.streak} dias)`);
    return sendJSON(req, res, 200, {
      ok: true,
      message: `Bónus de MZN ${value.toFixed(2)} reivindicado!`,
      streak: bonus.streak,
    });
  }

  if (pathname === "/referrals" && method === "GET") {
    const user = requireUser();
    if (!user) return;
    const referrals = db.referrals
      .filter((r) => r.referrer_id === user.id)
      .sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
    const paid = referrals.filter((r) => r.status === "PAID");
    return sendJSON(req, res, 200, {
      ok: true,
      referrals,
      stats: {
        total: referrals.length,
        paid: paid.length,
        pending: referrals.filter((r) => r.status === "PENDING").length,
        total_earned: round2(paid.reduce((s, r) => s + Number(r.bonus_amount || 0), 0)),
      },
    });
  }

  if (pathname === "/my-withdrawals" && method === "GET") {
    const user = requireUser();
    if (!user) return;
    const withdrawals = db.withdrawals
      .filter((w) => w.user_id === user.id)
      .sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
      .map(withdrawalRow);
    return sendJSON(req, res, 200, { ok: true, withdrawals });
  }

  if (pathname === "/user/account" && method === "GET") {
    const user = requireUser();
    if (!user) return;
    return sendJSON(req, res, 200, { ok: true, account: db.accounts[user.id] || null });
  }

  if (pathname === "/user/account" && method === "POST") {
    const user = requireUser();
    if (!user) return;
    const body = await readBody(req);
    if (!String(body.name || "").trim() || !String(body.account || "").trim()) {
      return sendJSON(req, res, 400, { ok: false, error: "Preenche o nome e o número da conta" });
    }
    db.accounts[user.id] = {
      user_id: user.id,
      user_name: user.name,
      account_name: body.name.trim(),
      account_number: body.account.trim(),
      bank_code: body.bankCode || "MZ0001",
      updated_at: nowISO(),
    };
    return sendJSON(req, res, 200, { ok: true, message: "Dados bancários salvos" });
  }

  if (pathname === "/user/password" && method === "POST") {
    const user = requireUser();
    if (!user) return;
    const body = await readBody(req);
    if (user.password !== String(body.oldPass || "")) {
      return sendJSON(req, res, 400, { ok: false, error: "Palavra-passe atual incorreta" });
    }
    if (String(body.newPass || "").length < 8) {
      return sendJSON(req, res, 400, { ok: false, error: "A nova palavra-passe deve ter pelo menos 8 caracteres" });
    }
    user.password = body.newPass;
    return sendJSON(req, res, 200, { ok: true, message: "Palavra-passe alterada" });
  }

  if (pathname === "/settings/payment" && method === "GET") {
    const user = requireUser();
    if (!user) return;
    return sendJSON(req, res, 200, {
      ok: true,
      payment: {
        mpesa: {
          account: db.settings.payment_account_mpesa || "",
          name: db.settings.payment_name_mpesa || "",
        },
        emola: {
          account: db.settings.payment_account_emola || "",
          name: db.settings.payment_name_emola || "",
        },
      },
    });
  }

  if (pathname === "/wallet/deposit-request" && method === "POST") {
    const user = requireUser();
    if (!user) return;
    if (db.settings.deposit_enabled === "false") {
      return sendJSON(req, res, 400, { ok: false, error: "As recargas estão temporariamente desativadas" });
    }
    const body = await readBody(req);
    const amount = round2(body.amount);
    const min = Number(db.settings.min_deposit || 0);
    if (!amount || amount < min) {
      return sendJSON(req, res, 400, { ok: false, error: `O valor mínimo de recarga é ${min.toFixed(2)} MZN` });
    }
    if (!["MPESA", "EMOLA"].includes(body.method)) {
      return sendJSON(req, res, 400, { ok: false, error: "Método de pagamento inválido" });
    }
    if (!String(body.confirmation_text || "").trim()) {
      return sendJSON(req, res, 400, { ok: false, error: "Informa o comprovativo da transferência" });
    }
    const deposit = {
      id: uid("dep"),
      user_id: user.id,
      amount,
      method: body.method,
      confirmation_text: body.confirmation_text.trim(),
      notes: body.confirmation_text.trim(),
      status: "PENDING",
      created_at: nowISO(),
      processed_at: null,
    };
    db.deposits.unshift(deposit);
    addLog("DEPOSIT_REQUESTED", user.name, `Pedido de recarga de MZN ${amount.toFixed(2)} via ${body.method}`);
    return sendJSON(req, res, 200, {
      ok: true,
      message: "Pedido de recarga enviado",
      deposit: depositRow(deposit),
    });
  }

  if (pathname === "/wallet/withdraw" && method === "POST") {
    const user = requireUser();
    if (!user) return;
    if (db.settings.withdrawal_enabled === "false") {
      return sendJSON(req, res, 400, { ok: false, error: "Os levantamentos estão temporariamente desativados" });
    }
    const body = await readBody(req);
    const amount = round2(body.amount);
    const min = Number(db.settings.min_withdrawal || 0);
    const wallet = walletOf(user.id);
    if (!amount || amount < min) {
      return sendJSON(req, res, 400, { ok: false, error: `O valor mínimo de levantamento é ${min.toFixed(2)} MZN` });
    }
    if (amount > wallet.balance) {
      return sendJSON(req, res, 400, { ok: false, error: "Saldo insuficiente" });
    }
    const account = db.accounts[user.id];
    if (!account) {
      return sendJSON(req, res, 400, { ok: false, error: "Configura os teus dados bancários antes de levantar" });
    }
    const feePercent = Number(db.settings.withdrawal_fee || 10);
    const fee = round2(amount * (feePercent / 100));
    const total = round2(amount - fee);
    const withdrawal = {
      id: uid("wd"),
      user_id: user.id,
      amount,
      fee,
      total,
      bank_code: account.bank_code,
      bank_name: account.bank_code === "MZ0002" ? "e-Mola" : "M-Pesa",
      account_number: account.account_number,
      bank_account: account.account_number,
      status: "PENDING",
      rejection_reason: null,
      created_at: nowISO(),
      processed_at: null,
    };
    addTransaction(user.id, "WITHDRAWAL", -amount, "PENDING", `Pedido de levantamento (taxa MZN ${fee.toFixed(2)})`);
    db.withdrawals.unshift(withdrawal);
    addLog("WITHDRAWAL_REQUESTED", user.name, `Pedido de saque de MZN ${amount.toFixed(2)}`);
    return sendJSON(req, res, 200, {
      ok: true,
      message: "Pedido de levantamento enviado",
      withdrawal: withdrawalRow(withdrawal),
    });
  }

  // ---- Admin: autenticação -------------------------------------------------
  if (pathname === "/admin/auth/login" && method === "POST") {
    const body = await readBody(req);
    const email = String(body.email || "").toLowerCase().trim();
    const admin = admins.find((a) => a.email.toLowerCase() === email && a.password === String(body.password || ""));
    if (!admin) {
      return sendJSON(req, res, 401, { ok: false, error: "Email ou palavra-passe inválidos" });
    }
    const token = crypto.randomUUID();
    sessions.set(token, { adminId: admin.id });
    setCookie(res, "kampar_admin", token);
    addLog("ADMIN_LOGIN", admin.name, "Login no painel administrativo");
    return sendJSON(req, res, 200, {
      ok: true,
      admin: { id: admin.id, name: admin.name, email: admin.email, role: admin.role },
    });
  }

  if (pathname === "/admin/auth/logout" && method === "POST") {
    const token = parseCookies(req).kampar_admin;
    if (token) sessions.delete(token);
    setCookie(res, "kampar_admin", "", 0);
    return sendJSON(req, res, 200, { ok: true });
  }

  if (pathname === "/admin/auth/me" && method === "GET") {
    const admin = getSessionAdmin(req);
    if (!admin) return sendJSON(req, res, 401, { ok: false, authenticated: false });
    return sendJSON(req, res, 200, {
      ok: true,
      authenticated: true,
      admin: { id: admin.id, name: admin.name, email: admin.email, role: admin.role },
    });
  }

  // ---- Admin: endpoints ----------------------------------------------------
  const requireAdmin = () => {
    const admin = getSessionAdmin(req);
    if (!admin) {
      sendJSON(req, res, 401, { ok: false, error: "Sessão de admin inválida" });
      return null;
    }
    return admin;
  };

  if (pathname === "/admin/stats" && method === "GET") {
    const admin = requireAdmin();
    if (!admin) return;
    const paidDeposits = db.deposits.filter((d) => d.status === "PAID");
    const pendingDeposits = db.deposits.filter((d) => d.status === "PENDING");
    const pendingWithdrawals = db.withdrawals.filter((w) => w.status === "PENDING");
    const paidWithdrawals = db.withdrawals.filter((w) => w.status === "PAID");
    const activeInvestments = db.investments.filter((i) => i.status === "ACTIVE");
    const totalDeposits = round2(paidDeposits.reduce((s, d) => s + Number(d.amount), 0));
    const totalWithdrawals = round2(paidWithdrawals.reduce((s, w) => s + Number(w.total || w.amount), 0));
    return sendJSON(req, res, 200, {
      ok: true,
      stats: {
        totalUsers: db.users.length,
        activeUsers: db.users.filter((u) => u.status === "ACTIVE").length,
        totalDeposits,
        pendingWithdrawals: round2(pendingWithdrawals.reduce((s, w) => s + Number(w.total || w.amount), 0)),
        pendingWithdrawalsCount: pendingWithdrawals.length,
        totalWithdrawals,
        netProfit: round2(totalDeposits - totalWithdrawals),
        totalInvestments: round2(activeInvestments.reduce((s, i) => s + Number(i.amount), 0)),
        totalBalance: round2(Object.values(db.wallets).reduce((s, w) => s + Number(w.balance), 0)),
        pendingDeposits: round2(pendingDeposits.reduce((s, d) => s + Number(d.amount), 0)),
        pendingDepositsCount: pendingDeposits.length,
      },
    });
  }

  if (pathname === "/admin/users" && method === "GET") {
    const admin = requireAdmin();
    if (!admin) return;
    const users = [...db.users]
      .sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
      .map(getUserWithBalance);
    return sendJSON(req, res, 200, { ok: true, users });
  }

  if (pathname === "/admin/users/balance" && method === "POST") {
    const admin = requireAdmin();
    if (!admin) return;
    const body = await readBody(req);
    const user = userById(body.user_id);
    const amount = round2(body.amount);
    if (!user) return sendJSON(req, res, 404, { ok: false, error: "Utilizador não encontrado" });
    if (!amount) return sendJSON(req, res, 400, { ok: false, error: "Valor inválido" });
    const reason = String(body.reason || "Ajuste manual").trim();
    addTransaction(
      user.id,
      amount > 0 ? "DEPOSIT" : "WITHDRAWAL",
      amount,
      "COMPLETED",
      `Ajuste de saldo: ${reason}`
    );
    addLog("USER_BALANCE_UPDATED", admin.name, `${amount > 0 ? "+" : ""}${amount} MZN para ${user.name} (${reason})`);
    return sendJSON(req, res, 200, { ok: true, message: "Saldo ajustado com sucesso" });
  }

  if (pathname === "/admin/users/status" && method === "POST") {
    const admin = requireAdmin();
    if (!admin) return;
    const body = await readBody(req);
    const user = userById(body.user_id);
    if (!user) return sendJSON(req, res, 404, { ok: false, error: "Utilizador não encontrado" });
    user.status = body.status === "BLOCKED" ? "BLOCKED" : "ACTIVE";
    addLog(
      user.status === "BLOCKED" ? "USER_BLOCKED" : "USER_UNBLOCKED",
      admin.name,
      `Utilizador ${user.status === "BLOCKED" ? "bloqueado" : "ativado"}: ${user.name}`
    );
    return sendJSON(req, res, 200, { ok: true });
  }

  if (pathname === "/admin/products" && method === "GET") {
    const admin = requireAdmin();
    if (!admin) return;
    const products = [...db.products].sort((a, b) => (a.sort_order || 0) - (b.sort_order || 0));
    return sendJSON(req, res, 200, { ok: true, products });
  }

  if (pathname === "/admin/products/save" && method === "POST") {
    const admin = requireAdmin();
    if (!admin) return;
    const body = await readBody(req);
    const name = String(body.name || "").trim();
    const price = round2(body.price);
    const daily = round2(body.daily_profit);
    const duration = Math.round(Number(body.duration_days));
    if (!name || !price || price <= 0 || daily < 0 || !duration || duration <= 0) {
      return sendJSON(req, res, 400, { ok: false, error: "Dados do produto inválidos" });
    }
    const payload = {
      name,
      description: String(body.description || "").trim(),
      price,
      daily_profit: daily,
      duration_days: duration,
      total_profit: round2(daily * duration),
      sort_order: Number(body.sort_order) || 0,
      image_url: body.image_url || "",
      status: ["ACTIVE", "INACTIVE", "COMING_SOON"].includes(body.status) ? body.status : "ACTIVE",
    };
    let product;
    if (body.id) {
      product = db.products.find((p) => p.id === body.id);
      if (!product) return sendJSON(req, res, 404, { ok: false, error: "Produto não encontrado" });
      Object.assign(product, payload);
      addLog("PRODUCT_UPDATED", admin.name, `Produto atualizado: ${name}`);
    } else {
      product = { id: uid("prd"), ...payload, created_at: nowISO() };
      db.products.push(product);
      addLog("PRODUCT_CREATED", admin.name, `Produto criado: ${name}`);
    }
    return sendJSON(req, res, 200, { ok: true, message: "Produto salvo!", product });
  }

  if (pathname === "/admin/products/delete" && method === "POST") {
    const admin = requireAdmin();
    if (!admin) return;
    const body = await readBody(req);
    const index = db.products.findIndex((p) => p.id === body.id);
    if (index === -1) return sendJSON(req, res, 404, { ok: false, error: "Produto não encontrado" });
    const [removed] = db.products.splice(index, 1);
    addLog("PRODUCT_DELETED", admin.name, `Produto eliminado: ${removed.name}`);
    return sendJSON(req, res, 200, { ok: true });
  }

  if (pathname === "/admin/deposits" && method === "GET") {
    const admin = requireAdmin();
    if (!admin) return;
    const deposits = [...db.deposits]
      .sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
      .map(depositRow);
    return sendJSON(req, res, 200, { ok: true, deposits });
  }

  if (pathname === "/admin/deposits/process" && method === "POST") {
    const admin = requireAdmin();
    if (!admin) return;
    const body = await readBody(req);
    const deposit = db.deposits.find((d) => d.id === body.deposit_id);
    if (!deposit) return sendJSON(req, res, 404, { ok: false, error: "Depósito não encontrado" });
    if (deposit.status !== "PENDING") {
      return sendJSON(req, res, 400, { ok: false, error: "Este depósito já foi processado" });
    }
    const user = userById(deposit.user_id);
    if (body.action === "approve") {
      deposit.status = "PAID";
      deposit.processed_at = nowISO();
      addTransaction(deposit.user_id, "DEPOSIT", deposit.amount, "COMPLETED", `Recarga aprovada — ${deposit.method}`);
      addLog("DEPOSIT_APPROVED", admin.name, `Recarga aprovada para ${user?.name} (MZN ${deposit.amount})`);
      return sendJSON(req, res, 200, { ok: true, message: "Recarga aprovada" });
    }
    if (body.action === "reject") {
      deposit.status = "CANCELLED";
      deposit.processed_at = nowISO();
      deposit.rejection_reason = body.reason || "Sem motivo indicado";
      addLog("DEPOSIT_REJECTED", admin.name, `Recarga rejeitada para ${user?.name} (MZN ${deposit.amount})`);
      return sendJSON(req, res, 200, { ok: true, message: "Recarga rejeitada" });
    }
    return sendJSON(req, res, 400, { ok: false, error: "Ação inválida" });
  }

  if (pathname === "/admin/withdrawals" && method === "GET") {
    const admin = requireAdmin();
    if (!admin) return;
    const withdrawals = [...db.withdrawals]
      .sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
      .map(withdrawalRow);
    return sendJSON(req, res, 200, { ok: true, withdrawals });
  }

  if (pathname === "/admin/withdrawals/process" && method === "POST") {
    const admin = requireAdmin();
    if (!admin) return;
    const body = await readBody(req);
    const withdrawal = db.withdrawals.find((w) => w.id === body.withdrawal_id);
    if (!withdrawal) return sendJSON(req, res, 404, { ok: false, error: "Saque não encontrado" });
    if (withdrawal.status !== "PENDING") {
      return sendJSON(req, res, 400, { ok: false, error: "Este saque já foi processado" });
    }
    const user = userById(withdrawal.user_id);
    if (body.action === "approve") {
      withdrawal.status = "PAID";
      withdrawal.processed_at = nowISO();
      const tx = db.transactions.find(
        (t) => t.user_id === withdrawal.user_id && t.type === "WITHDRAWAL" && t.status === "PENDING" && Math.abs(t.amount) === withdrawal.amount
      );
      if (tx) tx.status = "COMPLETED";
      addLog("WITHDRAWAL_APPROVED", admin.name, `Saque aprovado para ${user?.name} (MZN ${withdrawal.amount})`);
      return sendJSON(req, res, 200, { ok: true, message: "Saque aprovado" });
    }
    if (body.action === "reject") {
      withdrawal.status = "REJECTED";
      withdrawal.processed_at = nowISO();
      withdrawal.rejection_reason = body.reason || "Sem motivo indicado";
      const tx = db.transactions.find(
        (t) => t.user_id === withdrawal.user_id && t.type === "WITHDRAWAL" && t.status === "PENDING" && Math.abs(t.amount) === withdrawal.amount
      );
      if (tx) tx.status = "CANCELLED";
      addTransaction(withdrawal.user_id, "DEPOSIT", withdrawal.amount, "COMPLETED", "Reembolso de saque rejeitado");
      addLog("WITHDRAWAL_REJECTED", admin.name, `Saque rejeitado para ${user?.name} (MZN ${withdrawal.amount})`);
      return sendJSON(req, res, 200, { ok: true, message: "Saque rejeitado" });
    }
    return sendJSON(req, res, 400, { ok: false, error: "Ação inválida" });
  }

  if (pathname === "/admin/transactions" && method === "GET") {
    const admin = requireAdmin();
    if (!admin) return;
    const transactions = [...db.transactions]
      .sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
      .map((t) => {
        const user = userById(t.user_id);
        return { ...t, user_name: user?.name || "Desconhecido", phone_number: user?.phone_number || "" };
      });
    return sendJSON(req, res, 200, { ok: true, transactions });
  }

  if (pathname === "/admin/settings" && method === "GET") {
    const admin = requireAdmin();
    if (!admin) return;
    const settings = Object.entries(db.settings).map(([key, value]) => ({ key, value: String(value) }));
    return sendJSON(req, res, 200, { ok: true, settings });
  }

  if (pathname === "/admin/settings/save" && method === "POST") {
    const admin = requireAdmin();
    if (!admin) return;
    const body = await readBody(req);
    if (!Array.isArray(body.settings)) {
      return sendJSON(req, res, 400, { ok: false, error: "Formato de configurações inválido" });
    }
    for (const item of body.settings) {
      if (!item || !item.key) continue;
      db.settings[item.key] = String(item.value ?? "");
    }
    addLog("SETTINGS_UPDATED", admin.name, "Configurações atualizadas");
    return sendJSON(req, res, 200, { ok: true, message: "Configurações salvas" });
  }

  if (pathname === "/admin/logs" && method === "GET") {
    const admin = requireAdmin();
    if (!admin) return;
    const logs = [...db.logs].sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
    return sendJSON(req, res, 200, { ok: true, logs });
  }

  return sendError(req, res, 404, "Endpoint não encontrado");
}

// ---------------------------------------------------------------------------
// Ficheiros estáticos
// ---------------------------------------------------------------------------
const MIME = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".gif": "image/gif",
  ".svg": "image/svg+xml",
  ".webp": "image/webp",
  ".ico": "image/x-icon",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
  ".ttf": "font/ttf",
  ".txt": "text/plain; charset=utf-8",
  ".md": "text/markdown; charset=utf-8",
};

function serveStatic(req, res, pathname) {
  const blocked = ["/.git", "/mock-server", "/node_modules"];
  if (blocked.some((prefix) => pathname === prefix || pathname.startsWith(prefix + "/"))) {
    res.writeHead(403, { "Content-Type": "text/plain; charset=utf-8" });
    return res.end("403 Forbidden");
  }

  let relative;
  try {
    relative = decodeURIComponent(pathname);
  } catch {
    res.writeHead(400, { "Content-Type": "text/plain; charset=utf-8" });
    return res.end("400 Bad Request");
  }
  if (relative.endsWith("/")) relative += "index.html";

  const filePath = path.resolve(ROOT, "." + relative);
  if (!filePath.startsWith(ROOT + path.sep) && filePath !== ROOT) {
    res.writeHead(403, { "Content-Type": "text/plain; charset=utf-8" });
    return res.end("403 Forbidden");
  }

  let stat;
  try {
    stat = fs.statSync(filePath);
  } catch {
    res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
    return res.end("404 Not Found");
  }

  const target = stat.isDirectory() ? path.join(filePath, "index.html") : filePath;
  try {
    const data = fs.readFileSync(target);
    res.writeHead(200, {
      "Content-Type": MIME[path.extname(target).toLowerCase()] || "application/octet-stream",
      "Content-Length": data.length,
      "Cache-Control": "no-store",
    });
    return res.end(req.method === "HEAD" ? undefined : data);
  } catch {
    res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
    return res.end("404 Not Found");
  }
}

// ---------------------------------------------------------------------------
// Servidor
// ---------------------------------------------------------------------------
const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host || "127.0.0.1"}`);

  if (req.method === "OPTIONS") {
    const origin = req.headers.origin;
    res.writeHead(204, {
      "Access-Control-Allow-Origin": origin || "*",
      "Access-Control-Allow-Credentials": "true",
      "Access-Control-Allow-Headers": "Content-Type, Accept",
      "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
      "Access-Control-Max-Age": "86400",
    });
    return res.end();
  }

  const apiPrefixes = [
    "/auth",
    "/admin",
    "/wallet",
    "/products",
    "/transactions",
    "/investments",
    "/bonus",
    "/referrals",
    "/my-withdrawals",
    "/user",
    "/settings",
  ];
  // As páginas do painel vivem em /admin/*.html; a API vive em /admin/auth,
  // /admin/users, etc. Ficheiros .html e a pasta /admin/ são sempre estáticos.
  const isAdminPage =
    url.pathname === "/admin" ||
    url.pathname === "/admin/" ||
    url.pathname.endsWith(".html");
  const isApi =
    !isAdminPage &&
    apiPrefixes.some(
      (prefix) => url.pathname === prefix || url.pathname.startsWith(prefix + "/")
    );

  try {
    if (isApi) {
      await handleApi(req, res, url);
    } else if (req.method === "GET" || req.method === "HEAD") {
      serveStatic(req, res, url.pathname);
    } else {
      res.writeHead(405, { "Content-Type": "text/plain; charset=utf-8" });
      res.end("405 Method Not Allowed");
    }
  } catch (error) {
    console.error("Erro no servidor:", error);
    if (!res.headersSent) {
      sendJSON(req, res, 500, { ok: false, error: error.message || "Erro interno" });
    } else {
      res.end();
    }
  }
});

server.listen(PORT, HOST, () => {
  console.log("");
  console.log("  Kampar — servidor local");
  console.log("  -------------------------");
  console.log(`  Site:  http://127.0.0.1:${PORT}`);
  console.log(`  Admin: http://127.0.0.1:${PORT}/admin/`);
  console.log("");
  console.log("  Utilizador demo: 841234567 / 12345678");
  console.log("  Admin demo:      admin@kampar.co.mz / admin123");
  console.log("");
  console.log("  Dados em memória — Ctrl+C e reiniciar repõe tudo.");
  console.log("");
});
