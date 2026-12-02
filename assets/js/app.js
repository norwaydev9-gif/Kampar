const form = document.getElementById("loginForm");
const phone = document.getElementById("phone");
const password = document.getElementById("password");
const phoneError = document.getElementById("phoneError");
const passwordError = document.getElementById("passwordError");
const toggle = document.getElementById("togglePassword");
const button = document.getElementById("loginButton");
const toast = document.getElementById("toast");

const MOZ_PHONE_REGEX = /^8[2-7]\d{7}$/; // tmcel 82/83, Vodacom 84/85, Movitel 86/87 — 9 dígitos

// Máscara do telefone: só números, max 9 dígitos
phone.addEventListener("input", () => {
  phone.value = phone.value.replace(/\D/g, "").slice(0, 9);
});

// Verificar se veio do registo com sucesso
if (new URLSearchParams(location.search).get("registered") === "1") {
  setTimeout(
    () => showToast("Conta criada com sucesso! Já podes entrar.", "success"),
    200
  );
}

function showToast(m, type = "") {
  toast.textContent = m;
  toast.className = "toast " + type;
  toast.classList.add("show");
  clearTimeout(window.t);
  window.t = setTimeout(() => toast.classList.remove("show"), 3200);
}

function validate() {
  let ok = true;
  phoneError.textContent = "";
  passwordError.textContent = "";

  const digits = phone.value.trim();
  if (!digits) {
    phoneError.textContent = "Informe o seu número de telemóvel.";
    ok = false;
  } else if (!MOZ_PHONE_REGEX.test(digits)) {
    phoneError.textContent =
      "Número inválido. Use um número moçambicano (tmcel, Vodacom ou Movitel) com 9 dígitos.";
    ok = false;
  }

  if (!password.value) {
    passwordError.textContent = "Informe a sua palavra-passe.";
    ok = false;
  } else if (password.value.length < 8) {
    passwordError.textContent =
      "A palavra-passe deve ter pelo menos 8 caracteres.";
    ok = false;
  }
  return ok;
}

toggle.onclick = () => {
  const v = password.type === "text";
  password.type = v ? "password" : "text";
  toggle.textContent = v ? "Mostrar" : "Ocultar";
};

form.onsubmit = async (e) => {
  e.preventDefault();
  if (!validate()) return;

  button.classList.add("loading");
  button.querySelector("span").textContent = "A entrar...";

  try {
    // 🔥 IMPORTANTE: adicionar 258 na frente do telefone
    const fullPhone = `258${phone.value.trim()}`;

    const res = await fetch(`${API_BASE}/auth/login`, {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        phone: fullPhone, // ← enviar com 258
        password: password.value,
      }),
    });

    const data = await res.json().catch(() => null);

    if (!res.ok || !data || !data.ok) {
      showToast(
        (data && data.error) || "Não foi possível entrar. Tenta novamente.",
        "error"
      );
      button.classList.remove("loading");
      button.querySelector("span").textContent = "Entrar";
      return;
    }

    // ✅ Login bem-sucedido!
    showToast(`Login efetuado. Bem-vindo, ${data.user.name}!`, "success");

    // Salvar dados do usuário (opcional)
    localStorage.setItem("kampar_user", JSON.stringify(data.user));

    // 🔥 REDIRECIONAR PARA O DASHBOARD
    setTimeout(() => {
      window.location.href = "dashboard.html";
    }, 500);
  } catch (err) {
    showToast(
      "Não foi possível ligar ao servidor. Verifica se o backend está a correr.",
      "error"
    );
    button.classList.remove("loading");
    button.querySelector("span").textContent = "Entrar";
  }
};

// Demo button
document.getElementById("demoButton").onclick = () => {
  showToast("Modo demonstração: faz login com uma conta real.");
};

// Forgot password
document.getElementById("forgotLink").onclick = (e) => {
  e.preventDefault();
  showToast("A recuperação de senha ainda não está disponível.", "error");
};

// Link para registo
const registerLink = document.getElementById("registerLink");
if (registerLink) {
  registerLink.onclick = (e) => {
    e.preventDefault();
    window.location.href = "register.html";
  };
}

// ============================================
// VERIFICAR SE JÁ ESTÁ LOGADO (AO CARREGAR)
// ============================================
async function checkAlreadyLoggedIn() {
  try {
    const response = await fetch(`${API_BASE}/auth/me`, {
      credentials: "include",
    });

    if (response.ok) {
      const data = await response.json();
      if (data.ok && data.authenticated) {
        // Já está logado, vai direto para o dashboard
        window.location.href = "dashboard.html";
      }
    }
  } catch (error) {
    // Não está logado, fica na página de login
    console.log("Não autenticado");
  }
}

// Verificar ao carregar a página
checkAlreadyLoggedIn();
