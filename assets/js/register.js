const form = document.getElementById("registerForm"),
  name = document.getElementById("name"),
  phone = document.getElementById("phone"),
  password = document.getElementById("password"),
  confirmPassword = document.getElementById("confirmPassword"),
  nameError = document.getElementById("nameError"),
  phoneError = document.getElementById("phoneError"),
  passwordError = document.getElementById("passwordError"),
  confirmPasswordError = document.getElementById("confirmPasswordError"),
  toggle = document.getElementById("togglePassword"),
  toggleConfirm = document.getElementById("toggleConfirmPassword"),
  button = document.getElementById("registerButton"),
  toast = document.getElementById("toast"),
  refInput = document.getElementById("referralCode"),
  refField = document.getElementById("refField");

const MOZ_PHONE_REGEX = /^8[2-7]\d{7}$/;

// 🆕 Ler ?ref= da URL
const urlParams = new URLSearchParams(window.location.search);
const refFromUrl = (urlParams.get("ref") || "").toUpperCase().trim();

// Aplicar ao campo (se existir)
if (refFromUrl && refInput) {
  refInput.value = refFromUrl;
}

phone.addEventListener("input", () => {
  phone.value = phone.value.replace(/\D/g, "").slice(0, 9);
});

function showToast(m, type = "") {
  toast.textContent = m;
  toast.className = "toast " + type;
  toast.classList.add("show");
  clearTimeout(window.t);
  window.t = setTimeout(() => toast.classList.remove("show"), 3200);
}

function validate() {
  let ok = true;
  nameError.textContent = "";
  phoneError.textContent = "";
  passwordError.textContent = "";
  confirmPasswordError.textContent = "";

  if (name.value.trim().length < 2) {
    nameError.textContent = "Informe o teu nome completo.";
    ok = false;
  }

  const digits = phone.value.trim();
  if (!digits) {
    phoneError.textContent = "Informe o teu número de telemóvel.";
    ok = false;
  } else if (!MOZ_PHONE_REGEX.test(digits)) {
    phoneError.textContent =
      "Número inválido. Use um número moçambicano (tmcel, Vodacom ou Movitel) com 9 dígitos.";
    ok = false;
  }

  if (!password.value) {
    passwordError.textContent = "Escolhe uma palavra-passe.";
    ok = false;
  } else if (password.value.length < 8) {
    passwordError.textContent =
      "A palavra-passe deve ter pelo menos 8 caracteres.";
    ok = false;
  }

  if (!confirmPassword.value) {
    confirmPasswordError.textContent = "Confirma a tua palavra-passe.";
    ok = false;
  } else if (confirmPassword.value !== password.value) {
    confirmPasswordError.textContent = "As palavras-passe não coincidem.";
    ok = false;
  }

  return ok;
}

function wireToggle(btn, input) {
  btn.onclick = () => {
    const v = input.type === "text";
    input.type = v ? "password" : "text";
    btn.textContent = v ? "Mostrar" : "Ocultar";
  };
}
wireToggle(toggle, password);
wireToggle(toggleConfirm, confirmPassword);

form.onsubmit = async (e) => {
  e.preventDefault();
  if (!validate()) return;

  button.classList.add("loading");
  button.querySelector("span").textContent = "A criar...";

  try {
    const referralCodeFinal =
      (refInput?.value || refFromUrl || "").toUpperCase().trim() || undefined;

    const payload = {
      name: name.value.trim(),
      phone: phone.value.trim(),
      password: password.value,
    };
    if (referralCodeFinal) payload.referral_code = referralCodeFinal;

    const res = await fetch(`${API_BASE}/auth/register`, {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    const data = await res.json().catch(() => null);

    if (!res.ok || !data || !data.ok) {
      showToast(
        (data && data.error) ||
          "Não foi possível criar a conta. Tenta novamente.",
        "error"
      );
      return;
    }

    window.location.href = "index.html?registered=1";
  } catch (err) {
    showToast(
      "Não foi possível ligar ao servidor. Verifica se o backend está a correr.",
      "error"
    );
  } finally {
    button.classList.remove("loading");
    button.querySelector("span").textContent = "Criar conta";
  }
};
