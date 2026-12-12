// Cuenta de cliente y cartón de sellos. Los sellos y canjes solo los escribe el negocio (lo imponen las reglas de Firestore).
import { SELLOS_POR_PREMIO, auth, db, entrar, esDueno, sub, delMes, cartaDoc, mes, premios, mensajeError, signOut, deleteUser, onAuthStateChanged, doc, setDoc, deleteDoc, getDocs, onSnapshot, serverTimestamp } from "./fb.js";

const $ = id => document.getElementById(id);
const tarjeta = uid => doc(db, "alcor_tarjetas", uid);
const fallo = e => { $("cuenta-error").textContent = mensajeError(e); };

// Precios y platos agotados que marca el local.
onSnapshot(cartaDoc, d => window.aplicarCarta((d.data() || {}).platos || {}), () => {});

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

$("b-entrar").onclick = () => { $("cuenta-error").textContent = ""; entrar().catch(fallo); };
$("b-salir").onclick = () => signOut(auth);
$("b-borrar").onclick = async () => {
  const b = $("b-borrar");
  if (!b.dataset.seguro) { b.dataset.seguro = 1; b.textContent = "Pulsa otra vez para borrar tu cartón"; return; }
  const uid = auth.currentUser.uid;
  try {
    parar();
    for (const d of (await getDocs(sub(uid, "sellos"))).docs) await deleteDoc(d.ref);
    await deleteDoc(tarjeta(uid));
    // Borra también la cuenta de acceso; si Google pide volver a entrar, al menos se cierra la sesión.
    try { await deleteUser(auth.currentUser); } catch (_) { await signOut(auth); }
  } catch (e) { fallo(e); }
};

onAuthStateChanged(auth, async u => {
  parar();
  $("sin-sesion").hidden = !!u;
  $("con-sesion").hidden = !u;
  $("ir-panel").hidden = !esDueno(u);
  $("correo").textContent = u ? "Cuenta: " + u.email : "";
  // El dueño no tiene cartón: se le indica y se le manda a su panel.
  const dueno = esDueno(u);
  for (const id of ["sellos", "sellos-texto", "datos-cliente", "b-borrar"]) $(id).hidden = dueno;
  $("cuenta-error").textContent = "";
  $("b-cuenta").querySelector("span").textContent = u ? (esDueno(u) ? "Local: " : "") + u.email.split("@")[0] : "Entrar";
  $("b-cuenta").title = u ? u.email : "";
  const b = $("b-borrar"); delete b.dataset.seguro; b.textContent = "Borrar mi cartón";
  if (!u || dueno) return carton(0, 0);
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
