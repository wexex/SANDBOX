// Cuenta de cliente y cartón de sellos. Los sellos y canjes solo los escribe el negocio (lo imponen las reglas de Firestore).
import { initializeApp } from "https://www.gstatic.com/firebasejs/12.7.0/firebase-app.js";
import { getAuth, GoogleAuthProvider, signInWithPopup, signOut, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/12.7.0/firebase-auth.js";
import { getFirestore, collection, doc, setDoc, addDoc, deleteDoc, getDocs, query, where, onSnapshot, serverTimestamp, Timestamp } from "https://www.gstatic.com/firebasejs/12.7.0/firebase-firestore.js";

const SELLOS_POR_PREMIO = 8;               // sellos en el mismo mes para un plato gratis
const NEGOCIO = "wexex.automation@gmail.com"; // la cuenta que puede sellar (igual que en las reglas)

const app = initializeApp({
  apiKey: "AIzaSyBRSSVCoZkkszGPofJ1CRGNv3Pj1gPFU78",
  authDomain: "wexex-chat.firebaseapp.com",
  projectId: "wexex-chat",
  appId: "1:916894982677:web:eaa131522b4ecf0acfa41c"
});
const auth = getAuth(app), db = getFirestore(app);
const $ = id => document.getElementById(id);
const tarjeta = uid => doc(db, "alcor_tarjetas", uid);
const sub = (uid, n) => collection(db, "alcor_tarjetas", uid, n);
const inicioMes = () => { const d = new Date(); return Timestamp.fromDate(new Date(d.getFullYear(), d.getMonth(), 1)); };
const delMes = (uid, n) => query(sub(uid, n), where("creado", ">=", inicioMes()));
const mes = new Intl.DateTimeFormat("es-ES", { month: "long" }).format(new Date());
const fallo = e => { $("cuenta-error").textContent = e?.code === "permission-denied"
  ? "Las cuentas aún no están activadas (faltan las reglas de Firebase)." : "No se ha podido completar. Inténtalo de nuevo."; };
const premios = (s, c) => Math.max(Math.floor(s / SELLOS_POR_PREMIO) - c, 0);

function carton(sellos, canjes) {
  const libres = premios(sellos, canjes);
  const enCarton = sellos && sellos % SELLOS_POR_PREMIO === 0 && libres ? SELLOS_POR_PREMIO : sellos % SELLOS_POR_PREMIO;
  $("sellos").innerHTML = Array.from({ length: SELLOS_POR_PREMIO }, (_, i) => `<span class="${i < enCarton ? "lleno" : ""}">${i < enCarton ? "✓" : i + 1}</span>`).join("");
  $("sellos-texto").textContent = libres
    ? `¡Enhorabuena! Tienes ${libres} plato${libres > 1 ? "s" : ""} gratis. Enseña tu código al pedirlo.`
    : `Llevas ${sellos} sello${sellos === 1 ? "" : "s"} en ${mes}. Te faltan ${SELLOS_POR_PREMIO - enCarton} para un plato gratis.`;
}
carton(0, 0);

let paradas = [];
const parar = () => { paradas.forEach(f => f()); paradas = []; };

$("b-entrar").onclick = () => { $("cuenta-error").textContent = ""; signInWithPopup(auth, new GoogleAuthProvider()).catch(fallo); };
$("b-salir").onclick = () => signOut(auth);
$("b-borrar").onclick = async () => {
  const b = $("b-borrar");
  if (!b.dataset.seguro) { b.dataset.seguro = 1; b.textContent = "Pulsa otra vez para borrar tu cartón"; return; }
  const uid = auth.currentUser.uid;
  try {
    parar();
    for (const d of (await getDocs(sub(uid, "sellos"))).docs) await deleteDoc(d.ref);
    await deleteDoc(tarjeta(uid));
    await signOut(auth);
  } catch (e) { fallo(e); }
};

onAuthStateChanged(auth, async u => {
  parar();
  $("sin-sesion").hidden = !!u;
  $("con-sesion").hidden = !u;
  $("sellar").hidden = !(u && u.email === NEGOCIO && u.emailVerified);
  $("cuenta-error").textContent = "";
  $("b-cuenta").querySelector("span").textContent = u ? (u.displayName || "Mi cartón").split(" ")[0] : "Entrar";
  const b = $("b-borrar"); delete b.dataset.seguro; b.textContent = "Borrar mi cartón";
  if (!u) return carton(0, 0);
  const codigo = u.uid.slice(0, 6).toUpperCase();
  $("codigo").textContent = codigo;
  try {
    await setDoc(tarjeta(u.uid), { nombre: (u.displayName || "Cliente").split(" ")[0].slice(0, 60), codigo, actualizado: serverTimestamp() });
  } catch (e) { return fallo(e); }
  let s = 0, c = 0;
  paradas = [
    onSnapshot(delMes(u.uid, "sellos"), q => { s = q.size; carton(s, c); }, fallo),
    onSnapshot(delMes(u.uid, "canjes"), q => { c = q.size; carton(s, c); }, fallo)
  ];
});

// Pantalla del negocio
let cliente = null;
async function mostrarCliente() {
  const [s, c] = await Promise.all([getDocs(delMes(cliente.uid, "sellos")), getDocs(delMes(cliente.uid, "canjes"))]);
  const libres = premios(s.size, c.size);
  $("cliente").textContent = `${cliente.nombre}: ${s.size} sellos en ${mes} · ${libres} plato(s) gratis`;
  $("b-sello").hidden = false;
  $("b-canje").hidden = !libres;
}
$("buscar-cliente").onsubmit = async e => {
  e.preventDefault();
  $("b-sello").hidden = $("b-canje").hidden = true;
  try {
    const q = await getDocs(query(collection(db, "alcor_tarjetas"), where("codigo", "==", $("codigo-cliente").value.trim().toUpperCase())));
    if (q.size !== 1) { $("cliente").textContent = q.size ? "Código repetido: avisa al administrador." : "No hay ningún cliente con ese código."; return; }
    cliente = { uid: q.docs[0].id, nombre: q.docs[0].data().nombre };
    await mostrarCliente();
  } catch (err) { fallo(err); }
};
for (const [boton, lista] of [["b-sello", "sellos"], ["b-canje", "canjes"]]) {
  $(boton).onclick = async () => {
    $(boton).disabled = true;
    try { await addDoc(sub(cliente.uid, lista), { creado: serverTimestamp() }); await mostrarCliente(); }
    catch (e) { fallo(e); }
    $(boton).disabled = false;
  };
}
