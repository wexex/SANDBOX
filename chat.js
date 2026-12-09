// Cuenta y chat de clientes: se añade a la barra superior con una sola línea en la web.
import { initializeApp } from "https://www.gstatic.com/firebasejs/12.7.0/firebase-app.js";
import { getAuth, GoogleAuthProvider, signInWithPopup, signOut, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/12.7.0/firebase-auth.js";
import { getFirestore, collection, doc, setDoc, addDoc, query, orderBy, limitToLast, onSnapshot, serverTimestamp } from "https://www.gstatic.com/firebasejs/12.7.0/firebase-firestore.js";

// Configuración pública: el acceso lo controlan las reglas de Firestore.
const app = initializeApp({
  apiKey: "AIzaSyBRSSVCoZkkszGPofJ1CRGNv3Pj1gPFU78",
  authDomain: "wexex-chat.firebaseapp.com",
  projectId: "wexex-chat",
  storageBucket: "wexex-chat.firebasestorage.app",
  messagingSenderId: "916894982677",
  appId: "1:916894982677:web:eaa131522b4ecf0acfa41c"
});
const auth = getAuth(app), db = getFirestore(app);

const google = '<svg viewBox="0 0 48 48" width="20" height="20" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.100 3.600l6.800-6.800C35.800 2.400 30.300 0 24 0 14.600 0 6.500 5.400 2.600 13.200l7.900 6.200C12.400 13.700 17.700 9.500 24 9.500z"/><path fill="#4285F4" d="M47 24.500c0-1.600-.1-3.100-.4-4.500H24v9h12.900c-.6 3-2.300 5.500-4.800 7.200l7.700 6C44.300 38 47 31.800 47 24.500z"/><path fill="#FBBC05" d="M10.500 28.600A14.500 14.500 0 0 1 9.700 24c0-1.600.3-3.100.8-4.600l-7.900-6.200A24 24 0 0 0 0 24c0 3.900.9 7.500 2.600 10.800z"/><path fill="#34A853" d="M24 48c6.500 0 11.900-2.100 15.900-5.800l-7.700-6c-2.2 1.500-4.9 2.300-8.200 2.300-6.3 0-11.600-4.2-13.500-9.9l-7.9 6.100C6.500 42.600 14.600 48 24 48z"/></svg>';

document.head.insertAdjacentHTML("beforeend", `<style>
.cuenta{display:flex;align-items:center;gap:8px;position:relative;margin-left:12px}
.cuenta button{width:38px;height:38px;border-radius:50%;border:1px solid var(--linea,#e3e8f0);background:#fff;color:var(--color,#1d4ed8);display:inline-flex;align-items:center;justify-content:center;cursor:pointer;padding:0;overflow:hidden;font:700 15px system-ui}
.cuenta img{width:100%;height:100%}
.cuenta [hidden],#chat[hidden],#chat [hidden],#menu[hidden]{display:none!important}
#b-chat{background:#6366f1;border:0;cursor:pointer;font:700 17px "Inter",system-ui,sans-serif}
#b-chat[hidden]{display:none!important}
#menu{position:absolute;right:0;top:46px;background:#fff;border:1px solid #e3e8f0;border-radius:12px;padding:12px;box-shadow:0 10px 30px rgba(15,27,51,.18);z-index:60;white-space:nowrap;font-size:14px;color:#0f1b33}
#nombre{display:block;text-align:center}
#menu button{display:flex;width:100%;border-radius:8px;height:34px;margin-top:10px;font-weight:600}
#acceso{margin:auto;border:0;border-radius:16px;padding:28px 24px;width:min(340px,92vw);text-align:center;box-shadow:0 20px 60px rgba(15,27,51,.35);color:#0f1b33}
#acceso::backdrop{background:rgba(15,27,51,.55)}
#acceso h2{font-size:20px;margin:0 0 8px}#acceso h2::after{display:none}
#acceso p{font-size:14px;color:#4b5563;margin:0 0 18px}
#acceso button{font:600 15px system-ui;cursor:pointer;border-radius:10px;border:1px solid #d5dcea;background:#fff;color:#0f1b33;padding:11px 16px;display:flex;gap:10px;align-items:center;justify-content:center;width:100%}
#acceso .cerrar{border:0;color:#4b5563;font-weight:500;margin-top:8px}
#chat{position:fixed;right:16px;bottom:16px;width:360px;height:min(560px,calc(100dvh - 90px));z-index:80;background:#fff;border:1px solid #e3e8f0;border-radius:16px;box-shadow:0 20px 60px rgba(15,27,51,.3);display:flex;flex-direction:column;overflow:hidden;font-size:14px;color:#0f1b33}
#chat header{background:var(--oscuro,#0f1b33);color:#fff;padding:12px 14px;display:flex;justify-content:space-between;align-items:center;font-weight:700;border:0}
#chat header button{background:none;border:0;color:#fff;font-size:20px;cursor:pointer}
#lista{flex:1;overflow:auto;padding:12px;display:flex;flex-direction:column;gap:8px;background:#f4f7fb;text-align:left}
#lista p{margin:0;max-width:85%;padding:9px 12px;border-radius:14px;white-space:pre-wrap;overflow-wrap:anywhere;line-height:1.45}
#lista .cliente{align-self:flex-end;background:var(--color,#1d4ed8);color:#fff}
#lista .wexex{align-self:flex-start;background:#fff;border:1px solid #e3e8f0}
#envio{display:flex;gap:8px;padding:10px;margin:0}
#envio textarea{flex:1;font:16px system-ui;border:1px solid #d5dcea;border-radius:10px;padding:8px;resize:none}
#envio button{border:0;border-radius:10px;background:var(--color,#1d4ed8);color:#fff;font-weight:600;padding:0 14px;cursor:pointer}
#aviso{color:#b91c1c;margin:0;padding:0 12px 6px}
@media (max-width:640px){
#chat{inset:0;width:auto;height:100dvh;border-radius:0;border:0}
.barra nav a{padding:8px 4px}.barra .ic{width:20px}
.cuenta{margin-left:2px;gap:4px}.cuenta button{width:32px;height:32px}
.barra{gap:4px!important;padding-left:8px!important;padding-right:8px!important}
}
</style>`);

document.querySelector(".barra").insertAdjacentHTML("beforeend", `<div class="cuenta">
<button id="b-entrar" title="Iniciar sesión o registrarse" aria-label="Iniciar sesión o registrarse con Google">${google}</button>
<button id="b-perfil" title="Mi cuenta" aria-label="Mi cuenta" hidden></button>
<div id="menu" hidden><span id="nombre"></span><button id="b-salir">Cerrar sesión</button></div>
</div>`);

document.body.insertAdjacentHTML("beforeend", `<dialog id="acceso">
<h2>Iniciar sesión o registrarse</h2>
<p>Use su cuenta de Google para hablar con nosotros por el chat.</p>
<button id="b-google">${google} Continuar con Google</button>
<p id="error" role="alert"></p>
<button class="cerrar" id="b-cerrar">Ahora no</button>
</dialog>
<aside id="chat" hidden aria-label="Chat">
<header><span>Wexex Webs</span><button id="x" aria-label="Cerrar el chat">×</button></header>
<div id="lista"><p id="bienvenida" class="wexex">👋 ¡Hola! Soy Wexex Webs, cuénteme qué web necesita.

• Trato respetuoso; sin insultos ni spam.
• Chat para consultas sobre webs y servicios.
• No envíe contraseñas, datos bancarios, DNI ni datos de salud.
• Respondemos en cuanto sea posible; no es un servicio de urgencias.
• Precios orientativos hasta que haya presupuesto por escrito.
• La conversación se guarda y puede analizarse con herramientas de IA.
• Puede pedir que la borremos.

Al escribir en este chat acepta estas normas.</p></div>
<p id="aviso" role="alert"></p>
<form id="envio"><textarea id="texto" rows="2" maxlength="1000" placeholder="Escriba su mensaje…" required></textarea><button>Enviar</button></form>
</aside>`);

// El chat va el primero de los botones flotantes.
document.querySelector(".flotantes").insertAdjacentHTML("afterbegin", '<button type="button" id="b-chat" class="flotante" aria-label="Abrir el chat" hidden>Chat</button>');

const $ = id => document.getElementById(id);
const bienvenida = $("bienvenida");
const abajo = () => $("lista").scrollTop = $("lista").scrollHeight;
let parar = null;

$("b-entrar").onclick = () => { $("error").textContent = ""; $("acceso").showModal(); };
$("b-cerrar").onclick = () => $("acceso").close();
$("b-google").onclick = () => signInWithPopup(auth, new GoogleAuthProvider())
  .then(() => $("acceso").close())
  .catch(e => $("error").textContent = "No se pudo entrar (" + e.code + ").");
$("b-perfil").onclick = () => $("menu").hidden = !$("menu").hidden;
$("b-salir").onclick = () => signOut(auth);
$("b-chat").onclick = () => { $("menu").hidden = true; $("chat").hidden = !$("chat").hidden; abajo(); };
$("x").onclick = () => $("chat").hidden = true;

onAuthStateChanged(auth, user => {
  if (parar) parar();
  parar = null;
  $("aviso").textContent = "";
  $("lista").replaceChildren(bienvenida);
  $("b-entrar").hidden = !!user;
  $("b-chat").hidden = $("b-perfil").hidden = !user;
  $("menu").hidden = true;
  if (!user) { $("chat").hidden = true; return; }

  const inicial = (user.displayName || user.email || "?")[0].toUpperCase();
  $("b-perfil").textContent = inicial;
  if (user.photoURL) {
    const foto = new Image();
    foto.referrerPolicy = "no-referrer";
    foto.alt = "";
    foto.onload = () => $("b-perfil").replaceChildren(foto);
    foto.src = user.photoURL;
  }
  $("nombre").textContent = user.displayName || user.email;

  const q = query(collection(db, "chats", user.uid, "mensajes"), orderBy("creado"), limitToLast(100));
  // Cada recarga empieza con el chat limpio: lo anterior sigue guardado, pero no se muestra al cliente.
  let anteriores = null;
  parar = onSnapshot(q, snap => {
    if (!anteriores) {
      if (snap.metadata.fromCache) return;
      anteriores = new Set(snap.docs.filter(d => !d.metadata.hasPendingWrites).map(d => d.id));
    }
    $("lista").replaceChildren(bienvenida, ...snap.docs.filter(d => !anteriores.has(d.id)).map(d => {
      const p = document.createElement("p");
      p.className = d.data().autor === "wexex" ? "wexex" : "cliente";
      p.textContent = d.data().texto;
      return p;
    }));
    abajo();
  }, e => $("aviso").textContent = "No se pueden leer los mensajes (" + e.code + ").");
});

$("envio").onsubmit = async e => {
  e.preventDefault();
  const user = auth.currentUser, texto = $("texto").value.trim();
  if (!user || !texto) return;
  $("texto").value = "";
  $("aviso").textContent = "";
  try {
    await setDoc(doc(db, "chats", user.uid), { nombre: (user.displayName || "").slice(0, 100), correo: user.email, actualizado: serverTimestamp() });
    await addDoc(collection(db, "chats", user.uid, "mensajes"), { texto, autor: "cliente", creado: serverTimestamp() });
  } catch (err) {
    $("texto").value = texto;
    $("aviso").textContent = "No se pudo enviar (" + err.code + ").";
  }
};
$("texto").onkeydown = e => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); $("envio").requestSubmit(); } };
