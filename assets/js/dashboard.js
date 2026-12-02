// ============================================
// DASHBOARD COMPLETO - 100% FUNCIONAL
// ============================================

let currentUser = null;
let currentWallet = null;
let currentProducts = [];
let currentTransactions = [];
let currentInvestments = [];
let bonusStatus = { hasCheckedIn: false, streak: 0 };
let referralStats = { total: 0, paid: 0, pending: 0 };
let referralsList = [];

// ============================================
// INICIALIZAÇÃO
// ============================================

document.addEventListener("DOMContentLoaded", async function () {
  console.log("🚀 Kampar Dashboard carregando...");

  try {
    // Verificar autenticação
    const auth = await fetch(`${API_BASE}/auth/me`, {
      credentials: "include",
      headers: { Accept: "application/json" },
    });

    if (!auth.ok) {
      window.location.href = "index.html";
      return;
    }

    const authData = await auth.json();
    if (!authData.authenticated) {
      window.location.href = "index.html";
      return;
    }

    currentUser = authData.user;
    console.log("✅ Usuário logado:", currentUser.name);

    // Mostrar dados do usuário
    displayUser(currentUser);

    // Carregar TODOS os dados
    await loadAllData();

    console.log("✅ Dashboard carregado com sucesso!");
  } catch (error) {
    console.error("❌ Erro no dashboard:", error);
    showToast("Erro ao carregar dashboard", "error");
    setTimeout(() => {
      window.location.href = "index.html";
    }, 2000);
  }
});

async function loadAllData() {
  await Promise.all([
    loadWallet(),
    loadProducts(),
    loadTransactions(),
    loadInvestments(),
    loadBonusStatus(),
    loadReferrals(),
  ]);
}

// ============================================
// EXIBIR USUÁRIO
// ============================================

function displayUser(user) {
  document.getElementById("userName").textContent = user.name;
  document.getElementById("referralCode").textContent =
    user.referral_code || "------";
}

// ============================================
// COPIAR REFERRAL
// ============================================

document
  .getElementById("copyReferralBtn")
  .addEventListener("click", function () {
    const code = document.getElementById("referralCode").textContent;
    if (code && code !== "------") {
      navigator.clipboard
        .writeText(code)
        .then(() => {
          this.textContent = "✅ Copiado!";
          this.classList.add("copied");
          showToast("Código copiado! Compartilhe com amigos! 📋", "success");
          setTimeout(() => {
            this.textContent = "Copiar";
            this.classList.remove("copied");
          }, 2000);
        })
        .catch(() => {
          const range = document.createRange();
          range.selectNode(document.getElementById("referralCode"));
          window.getSelection().removeAllRanges();
          window.getSelection().addRange(range);
          document.execCommand("copy");
          showToast("Código copiado! 📋", "success");
        });
    }
  });

// ============================================
// CARREGAR WALLET
// ============================================

async function loadWallet() {
  try {
    const response = await fetch(`${API_BASE}/wallet`, {
      credentials: "include",
    });

    if (!response.ok) throw new Error("Erro ao carregar wallet");

    const data = await response.json();

    if (data.ok && data.wallet) {
      currentWallet = data.wallet;
      const balance = parseFloat(data.wallet.balance) || 0;
      document.getElementById(
        "balanceDisplay"
      ).textContent = `${balance.toLocaleString("pt-MZ", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}MZN`;

      // Rendimento total é preenchido por loadTransactions() com dados reais.
      console.log("💰 Saldo carregado:", balance);
    } else {
      document.getElementById("balanceDisplay").textContent = "0,00MZN";
    }
  } catch (error) {
    console.error("Erro ao carregar wallet:", error);
    document.getElementById("balanceDisplay").textContent = "0,00MZN";
  }
}

// ============================================
// CARREGAR PRODUTOS
// ============================================

async function loadProducts() {
  const container = document.getElementById("productsContainer");

  try {
    const response = await fetch(`${API_BASE}/products`);

    if (!response.ok) throw new Error("Erro ao carregar produtos");

    const data = await response.json();

    if (data.ok && data.products && data.products.length > 0) {
      currentProducts = data.products;
      renderProducts(data.products);
      console.log("📦 Produtos carregados:", data.products.length);
    } else {
      container.innerHTML = `
        <div class="empty-transactions">
          <p>📭 Nenhum produto disponível no momento</p>
        </div>
      `;
    }
  } catch (error) {
    console.error("Erro ao carregar produtos:", error);
    container.innerHTML = `
      <div class="empty-transactions">
        <p>❌ Erro ao carregar produtos</p>
        <button onclick="loadProducts()" style="margin-top:10px;padding:8px 20px;background:#13a877;color:#fff;border:none;border-radius:8px;cursor:pointer;">
          Tentar novamente
        </button>
      </div>
    `;
  }
}

function renderProducts(products) {
  const container = document.getElementById("productsContainer");

  container.innerHTML = products
    .map(
      (product) => `
      <div class="product-card">
        <div class="product-top">
          <div class="product-image-placeholder">
            <span style="font-size:32px;">☀️</span>
          </div>
          <div class="product-info">
            <div class="product-name">${product.name}</div>
            <div class="product-detail">
              <span class="label">Rendimento diário</span>
              <span class="value green">${parseFloat(
                product.daily_profit
              ).toLocaleString("pt-MZ", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}MZN</span>
            </div>
            <div class="product-detail">
              <span class="label">Prazo</span>
              <span class="value">${product.duration_days} dias</span>
            </div>
            <div class="product-detail">
              <span class="label">Rendimento total</span>
              <span class="value green">${parseFloat(
                product.total_profit
              ).toLocaleString("pt-MZ", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}MZN</span>
            </div>
          </div>
        </div>
        <div class="product-footer">
          <span class="product-price">${parseFloat(product.price).toLocaleString("pt-MZ", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}MZN</span>
          <button class="invest-btn" onclick="openInvestModal('${product.id}')">
            💎 Investir
          </button>
        </div>
      </div>
    `
    )
    .join("");
}

// ============================================
// CARREGAR TRANSAÇÕES
// ============================================

async function loadTransactions() {
  const container = document.getElementById("transactionsContainer");

  try {
    const response = await fetch(`${API_BASE}/transactions`, {
      credentials: "include",
    });

    if (!response.ok) throw new Error("Erro ao carregar transações");

    const data = await response.json();

    if (data.ok && data.transactions && data.transactions.length > 0) {
      currentTransactions = data.transactions;
      const earnings = data.transactions
        .filter((t) => ["PROFIT", "BONUS", "REFERRAL"].includes(t.type))
        .reduce((sum, t) => sum + (parseFloat(t.amount || 0) || 0), 0);
      document.getElementById(
        "totalEarnings"
      ).textContent = `${earnings.toLocaleString("pt-MZ", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}MZN`;
      // 🔥 PASSA O LIMITE DE 2 TRANSAÇÕES
      renderTransactions(data.transactions, 2);
      console.log("📊 Transações carregadas:", data.transactions.length);
    } else {
      container.innerHTML = `
                <div class="empty-transactions">
                    <p>📭 Nenhuma transação ainda</p>
                    <p style="font-size:12px;color:#c0c8d4;">Suas transações aparecerão aqui</p>
                </div>
            `;
    }
  } catch (error) {
    console.error("Erro ao carregar transações:", error);
    container.innerHTML = `
            <div class="empty-transactions">
                <p>❌ Erro ao carregar transações</p>
            </div>
        `;
  }
}

function renderTransactions(transactions, limit = 4) {
  const container = document.getElementById("transactionsContainer");

  // Limitar o número de transações exibidas
  const displayTransactions = transactions.slice(0, limit);
  const hasMore = transactions.length > limit;

  if (!displayTransactions || displayTransactions.length === 0) {
    container.innerHTML = `
            <div class="empty-transactions">
                <p>📭 Nenhuma transação ainda</p>
                <p style="font-size:12px;color:#c0c8d4;">Suas transações aparecerão aqui</p>
            </div>
        `;
    return;
  }

  const icons = {
    DEPOSIT: "💰",
    WITHDRAWAL: "🏦",
    INVESTMENT: "💎",
    PROFIT: "📈",
    BONUS: "🎁",
    REFERRAL: "👥",
  };

  const labels = {
    DEPOSIT: "Depósito",
    WITHDRAWAL: "Levantamento",
    INVESTMENT: "Investimento",
    PROFIT: "Lucro",
    BONUS: "Bónus",
    REFERRAL: "Indicação",
  };

  let html = displayTransactions
    .map((t) => {
      const isPositive =
        t.type === "DEPOSIT" ||
        t.type === "PROFIT" ||
        t.type === "BONUS" ||
        t.type === "REFERRAL";
      const amount = parseFloat(t.amount) || 0;
      const date = new Date(t.created_at);
      const dateStr = date.toLocaleDateString("pt-MZ", {
        day: "2-digit",
        month: "short",
      });
      const timeStr = date.toLocaleTimeString("pt-MZ", {
        hour: "2-digit",
        minute: "2-digit",
      });

      return `
            <div class="transaction-item">
                <div class="transaction-left">
                    <div class="transaction-icon ${t.type.toLowerCase()}">
                        ${icons[t.type] || "💳"}
                    </div>
                    <div class="transaction-info">
                        <span class="transaction-title">${
                          labels[t.type] || t.type
                        }</span>
                        <span class="transaction-date">${dateStr} • ${timeStr}</span>
                    </div>
                </div>
                <div style="display:flex;flex-direction:column;align-items:flex-end;">
                    <span class="transaction-amount ${
                      isPositive ? "positive" : "negative"
                    }">
                        ${isPositive ? "+" : "−"}${amount.toLocaleString("pt-MZ", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}MZN
                    </span>
                    <span class="transaction-status ${(
                      t.status || "completed"
                    ).toLowerCase()}">
                        ${(t.status || "COMPLETED").toUpperCase()}
                    </span>
                </div>
            </div>
        `;
    })
    .join("");

  // 🔥 ADICIONAR BOTÃO "VER TODAS" SE HOUVER MAIS TRANSAÇÕES
  if (hasMore) {
    html += `
            <div style="padding:12px 16px;text-align:center;border-top:1px solid #f0f4f9;">
                <a href="balance-details.html" style="
                    display:inline-block;
                    padding:8px 24px;
                    background:#13a877;
                    color:#fff;
                    border:none;
                    border-radius:20px;
                    font-size:13px;
                    font-weight:600;
                    cursor:pointer;
                    text-decoration:none;
                    transition:all 0.2s;
                    box-shadow:0 2px 8px rgba(19,168,119,0.2);
                " onmouseover="this.style.transform='translateY(-1px)'" onmouseout="this.style.transform='translateY(0)'">
                    📊 Ver todas as transações
                </a>
            </div>
        `;
  }

  container.innerHTML = html;
}
// ============================================
// 🆕 CARREGAR INVESTIMENTOS
// ============================================

async function loadInvestments() {
  try {
    const response = await fetch(`${API_BASE}/investments`, {
      credentials: "include",
    });

    if (!response.ok) throw new Error("Erro ao carregar investimentos");

    const data = await response.json();

    if (data.ok && data.investments) {
      currentInvestments = data.investments;
      console.log("📊 Investimentos carregados:", data.investments.length);
    }
  } catch (error) {
    console.error("Erro ao carregar investimentos:", error);
  }
}

// ============================================
// 🆕 CHECK-IN DIÁRIO
// ============================================

async function loadBonusStatus() {
  try {
    const response = await fetch(`${API_BASE}/bonus/status`, {
      credentials: "include",
    });

    if (!response.ok) throw new Error("Erro ao carregar status do bónus");

    const data = await response.json();

    if (data.ok) {
      bonusStatus = data;
      console.log("🎁 Status do bónus:", bonusStatus);

      // Atualizar botão de bónus
      const bonusBtn = document.querySelector('.action-btn[onclick*="bonus"]');
      if (bonusBtn) {
        if (bonusStatus.hasCheckedIn) {
          bonusBtn.innerHTML = `
            <span class="action-icon">✅</span>
            <span class="action-label">Bónus ${bonusStatus.streak} dias</span>
          `;
        } else {
          bonusBtn.innerHTML = `
            <span class="action-icon">🎁</span>
            <span class="action-label">Bónus</span>
          `;
        }
      }
    }
  } catch (error) {
    console.error("Erro ao carregar status do bónus:", error);
  }
}

async function doCheckin() {
  try {
    showToast("🔄 Processando check-in...", "");

    const response = await fetch(`${API_BASE}/bonus/checkin`, {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
    });

    const data = await response.json();

    if (!response.ok || !data.ok) {
      showToast(data.error || "Erro ao fazer check-in", "error");
      return;
    }

    showToast(`🎁 ${data.message}`, "success");

    // Recarregar dados
    await loadAllData();

    // Fechar modal se estiver aberto
    closeModal("actionModal");
  } catch (error) {
    console.error("Erro no check-in:", error);
    showToast("Erro ao processar check-in", "error");
  }
}

// ============================================
// 🆕 INVESTIR (REAL)
// ============================================

function openInvestModal(productId) {
  const product = currentProducts.find((p) => p.id === productId);
  if (!product) {
    showToast("Produto não encontrado", "error");
    return;
  }

  const modal = document.getElementById("investModal");
  const body = document.getElementById("investModalBody");

  const balance = parseFloat(currentWallet?.balance || 0);
  const price = parseFloat(product.price);
  const canAfford = balance >= price;

  body.innerHTML = `
    <div style="text-align:center;margin-bottom:16px;">
      <h3 style="font-size:20px;color:#13a877;">${product.name}</h3>
      <p style="color:#8a9bb0;font-size:14px;">${
        product.description || "Invista neste projeto"
      }</p>
    </div>
    
    <div class="invest-detail">
      <span class="label">💰 Preço</span>
      <span class="value">${price.toLocaleString("pt-MZ", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}MZN</span>
    </div>
    <div class="invest-detail">
      <span class="label">📈 Rendimento diário</span>
      <span class="value" style="color:#13a877;">${parseFloat(
        product.daily_profit
      ).toLocaleString("pt-MZ", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}MZN</span>
    </div>
    <div class="invest-detail">
      <span class="label">⏱️ Prazo</span>
      <span class="value">${product.duration_days} dias</span>
    </div>
    <div class="invest-detail">
      <span class="label">💎 Rendimento total</span>
      <span class="value" style="color:#13a877;">${parseFloat(
        product.total_profit
      ).toLocaleString("pt-MZ", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}MZN</span>
    </div>
    <div class="invest-detail" style="border-bottom:2px solid #e8f5e9;">
      <span class="label">💰 Seu saldo</span>
      <span class="value" style="color:${canAfford ? "#13a877" : "#e53935"};">
        ${balance.toLocaleString("pt-MZ", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}MZN
        ${!canAfford ? " ⚠️ Saldo insuficiente" : ""}
      </span>
    </div>
    
    <button class="invest-btn-confirm" 
            onclick="confirmInvestment('${product.id}')"
            ${
              !canAfford
                ? 'disabled style="opacity:0.5;cursor:not-allowed;"'
                : ""
            }>
      ${canAfford ? "✅ Confirmar Investimento" : "❌ Saldo Insuficiente"}
    </button>
    <p style="text-align:center;font-size:12px;color:#8a9bb0;margin-top:12px;">
      🔒 Seu investimento será processado imediatamente
    </p>
  `;

  modal.classList.add("active");
}

async function confirmInvestment(productId) {
  const product = currentProducts.find((p) => p.id === productId);
  if (!product) {
    showToast("Produto não encontrado", "error");
    return;
  }

  const balance = parseFloat(currentWallet?.balance || 0);
  const price = parseFloat(product.price);

  if (balance < price) {
    showToast("Saldo insuficiente!", "error");
    return;
  }

  try {
    showToast("🔄 Processando investimento...", "");

    const response = await fetch(`${API_BASE}/investments/buy`, {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ product_id: productId }),
    });

    const data = await response.json();

    if (!response.ok || !data.ok) {
      showToast(data.error || "Erro ao processar investimento", "error");
      return;
    }

    showToast(
      `🚀 Investimento em ${product.name} realizado com sucesso!`,
      "success"
    );
    closeModal("investModal");

    // Recarregar dados
    setTimeout(async () => {
      await loadAllData();
    }, 500);
  } catch (error) {
    console.error("Erro no investimento:", error);
    showToast("Erro ao processar investimento", "error");
  }
}

// ============================================
// 🆕 REFERRALS
// ============================================

async function loadReferrals() {
  try {
    const response = await fetch(`${API_BASE}/referrals`, {
      credentials: "include",
    });

    if (!response.ok) throw new Error("Erro ao carregar referrals");

    const data = await response.json();

    if (data.ok) {
      referralsList = data.referrals || [];
      referralStats = data.stats || { total: 0, paid: 0, pending: 0 };
      console.log("👥 Referrals carregados:", referralsList.length);
    }
  } catch (error) {
    console.error("Erro ao carregar referrals:", error);
  }
}

// ============================================
// MODAL DE AÇÕES RÁPIDAS (ATUALIZADO)
// ============================================

function openModal(action) {
  const modal = document.getElementById("actionModal");
  const title = document.getElementById("actionModalTitle");
  const body = document.getElementById("actionModalBody");

  const titles = {
    deposit: "💳 Recarga",
    withdraw: "🏦 Levantamento",
    bonus: "🎁 Bónus Diário",
    help: "❓ Ajuda",
    investments: "📊 Meus Investimentos",
    wallet: "💰 Carteira",
    profile: "👤 Perfil",
  };

  const contents = {
    deposit: `
    <div style="text-align:center;padding:10px 0;">
        <div style="font-size:48px;margin-bottom:16px;">💳</div>
        <h3 style="margin-bottom:8px;">Recarga</h3>
        <p style="color:#8a9bb0;margin-bottom:16px;">Adicione fundos à sua carteira</p>
        <button onclick="window.location.href='recharge.html'" style="width:100%;padding:14px;background:linear-gradient(135deg,#13a877,#1fe3a2);color:#fff;border:none;border-radius:12px;font-size:16px;font-weight:600;cursor:pointer;box-shadow:0 4px 16px rgba(19,168,119,0.25);">
            💳 Ir para Recarga
        </button>
    </div>
`,
    withdraw: `
    <div style="text-align:center;padding:10px 0;">
        <div style="font-size:48px;margin-bottom:16px;">🏦</div>
        <h3 style="margin-bottom:8px;">Levantamento</h3>
        <p style="color:#8a9bb0;margin-bottom:16px;">Retire seus fundos</p>
        <button onclick="window.location.href='withdraw.html'" style="width:100%;padding:14px;background:linear-gradient(135deg,#e53935,#ff6f60);color:#fff;border:none;border-radius:12px;font-size:16px;font-weight:600;cursor:pointer;box-shadow:0 4px 16px rgba(229,57,53,0.25);">
            🏦 Ir para Levantamento
        </button>
        <button onclick="closeModal('actionModal')" style="width:100%;padding:12px;margin-top:8px;background:#f0f4f9;color:#101a26;border:none;border-radius:12px;font-size:14px;font-weight:500;cursor:pointer;">
            Fechar
        </button>
    </div>
`,
    bonus: `
    <div style="text-align:center;padding:10px 0;">
        <div style="font-size:48px;margin-bottom:16px;">🎁</div>
        <h3 style="margin-bottom:8px;">Bónus Diário</h3>
        <p style="color:#8a9bb0;margin-bottom:16px;">Ganhe recompensas todos os dias</p>
        <button onclick="window.location.href='bonus.html'" style="width:100%;padding:14px;background:linear-gradient(135deg,#13a877,#1fe3a2);color:#fff;border:none;border-radius:12px;font-size:16px;font-weight:600;cursor:pointer;box-shadow:0 4px 16px rgba(19,168,119,0.25);">
            🎁 Ir para Bónus
        </button>
    </div>
    `,
    help: `
      <div style="text-align:center;padding:10px 0;">
        <div style="font-size:48px;margin-bottom:16px;">❓</div>
        <h3 style="margin-bottom:8px;">Central de Ajuda</h3>
        <p style="color:#8a9bb0;margin-bottom:16px;">Como podemos ajudar?</p>
        <div style="text-align:left;">
          <div style="padding:10px 0;border-bottom:1px solid #f0f4f9;display:flex;align-items:center;gap:12px;cursor:pointer;">
            <span>📖</span>
            <span>Guia do usuário</span>
          </div>
          <div style="padding:10px 0;border-bottom:1px solid #f0f4f9;display:flex;align-items:center;gap:12px;cursor:pointer;">
            <span>💬</span>
            <span>Chat ao vivo</span>
          </div>
          <div style="padding:10px 0;display:flex;align-items:center;gap:12px;cursor:pointer;">
            <span>📧</span>
            <span>suporte@kampar.co.mz</span>
          </div>
        </div>
        <button onclick="closeModal('actionModal')" style="width:100%;padding:12px;background:#13a877;color:#fff;border:none;border-radius:12px;font-weight:600;cursor:pointer;margin-top:16px;">
          Fechar
        </button>
      </div>
    `,
    investments: `
    <div style="text-align:center;padding:10px 0;">
        <h3 style="margin-bottom:8px;">📊 Meus Investimentos</h3>
        <p style="color:#8a9bb0;margin-bottom:16px;">Acompanhe seus investimentos</p>
        <button onclick="window.location.href='investments.html'" style="width:100%;padding:14px;background:linear-gradient(135deg,#13a877,#1fe3a2);color:#fff;border:none;border-radius:12px;font-size:16px;font-weight:600;cursor:pointer;box-shadow:0 4px 16px rgba(19,168,119,0.25);">
            💎 Ver Meus Investimentos
        </button>
        <button onclick="closeModal('actionModal')" style="width:100%;padding:12px;margin-top:8px;background:#f0f4f9;color:#101a26;border:none;border-radius:12px;font-weight:500;cursor:pointer;">
            Fechar
        </button>
    </div>
`,
    wallet: `
    <div style="text-align:center;padding:10px 0;">
        <h3 style="margin-bottom:8px;">💰 Carteira</h3>
        <p style="color:#8a9bb0;margin-bottom:16px;">Detalhes da sua carteira</p>
        <div style="background:linear-gradient(135deg,#e8f5e9,#c8e6c9);border-radius:16px;padding:24px;margin-bottom:12px;">
            <p style="font-size:12px;color:#2e7d32;">Saldo disponível</p>
            <p style="font-size:32px;font-weight:700;color:#13a877;">${parseFloat(
              currentWallet?.balance || 0
            ).toLocaleString("pt-MZ", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}MZN</p>
        </div>
        <button onclick="window.location.href='balance-details.html'" style="width:100%;padding:12px;background:#13a877;color:#fff;border:none;border-radius:12px;font-weight:600;cursor:pointer;margin-bottom:8px;">
            📊 Ver Detalhes de Saldo
        </button>
        <button onclick="closeModal('actionModal')" style="width:100%;padding:12px;background:#f0f4f9;color:#101a26;border:none;border-radius:12px;font-weight:500;cursor:pointer;">
            Fechar
        </button>
    </div>
`,
    profile: `
    <div style="text-align:center;padding:10px 0;">
        <h3 style="margin-bottom:8px;">👤 Meu Perfil</h3>
        <p style="color:#8a9bb0;margin-bottom:16px;">Gerencie sua conta</p>
        <button onclick="window.location.href='profile.html'" style="width:100%;padding:14px;background:linear-gradient(135deg,#13a877,#1fe3a2);color:#fff;border:none;border-radius:12px;font-size:16px;font-weight:600;cursor:pointer;box-shadow:0 4px 16px rgba(19,168,119,0.25);">
            👤 Ir para Perfil
        </button>
        <button onclick="closeModal('actionModal')" style="width:100%;padding:12px;margin-top:8px;background:#f0f4f9;color:#101a26;border:none;border-radius:12px;font-size:14px;font-weight:500;cursor:pointer;">
            Fechar
        </button>
    </div>
`,
  };

  title.textContent = titles[action] || "Ação";
  body.innerHTML =
    contents[action] || "<p>Funcionalidade em desenvolvimento 🚀</p>";
  modal.classList.add("active");
}

function closeModal(id) {
  document.getElementById(id).classList.remove("active");
}

// ============================================
// LOGOUT
// ============================================

document
  .getElementById("logoutBtn")
  .addEventListener("click", async function () {
    try {
      await fetch(`${API_BASE}/auth/logout`, {
        method: "POST",
        credentials: "include",
      });
      localStorage.removeItem("kampar_user");
      window.location.href = "index.html";
    } catch (error) {
      console.error("Erro no logout:", error);
      window.location.href = "index.html";
    }
  });

// ============================================
// TOAST
// ============================================

function showToast(message, type = "") {
  const toast = document.getElementById("toast");
  toast.textContent = message;
  toast.className = "toast " + type;

  void toast.offsetWidth;

  toast.classList.add("show");
  clearTimeout(toast._timeout);
  toast._timeout = setTimeout(() => {
    toast.classList.remove("show");
  }, 3000);
}

// ============================================
// FECHAR MODAIS AO CLICAR FORA
// ============================================

document.querySelectorAll(".modal-overlay").forEach((modal) => {
  modal.addEventListener("click", function (e) {
    if (e.target === this) {
      this.classList.remove("active");
    }
  });
});

// ============================================
// RECARREGAR DADOS PERIODICAMENTE
// ============================================

setInterval(() => {
  loadWallet();
  loadTransactions();
  loadInvestments();
  loadBonusStatus();
}, 1000);

console.log("📱 Kampar Dashboard v2.0 - 100% FUNCIONAL!");
