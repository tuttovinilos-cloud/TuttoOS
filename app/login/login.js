"use strict";
// Prototipo local: no autentica usuarios reales, no conecta a Supabase.
const form = document.querySelector("#login-form");
const username = document.querySelector("#username");
const pin = document.querySelector("#pin");
const toggle = document.querySelector("#toggle-pin");
const message = document.querySelector("#message");
function showMessage(text, type = "") {
  message.textContent = text;
  message.className = "message" + (type ? " " + type : "");
  message.hidden = false;
}
toggle.addEventListener("click", () => {
  const visible = pin.type === "password";
  pin.type = visible ? "text" : "password";
  toggle.setAttribute("aria-pressed", String(visible));
  toggle.setAttribute("aria-label", visible ? "Ocultar PIN" : "Mostrar PIN");
  toggle.querySelector(".eye").textContent = visible ? "Ocultar" : "Mostrar";
});
form.addEventListener("submit", event => {
  event.preventDefault();
  if (!username.value.trim()) { showMessage("Introduce el usuario."); username.focus(); return; }
  if (!pin.value) { showMessage("Introduce el PIN."); pin.focus(); return; }
  if (username.value.trim().toLowerCase() === "demo" && pin.value === "1234") {
    showMessage("Acceso de prueba correcto. No se ha creado una sesión real.", "success");
    pin.value = "";
  } else {
    showMessage("Credenciales de prueba incorrectas. Usa demo y 1234.");
  }
});
document.querySelector("#biometric").addEventListener("click", () => {
  showMessage("La biometría se conectará cuando configuremos la autenticación real.", "info");
});