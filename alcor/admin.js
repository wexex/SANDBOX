// Panel del dueño. Lo que protege los datos son las reglas de Firestore, no esta página.
import { auth, db, entrar, esDueno, sub, delMes, cartaDoc, mes, premios, mensajeError, signOut, onAuthStateChanged, collection, addDoc, setDoc, getDocs, onSnapshot, serverTimestamp } from "./fb.js";

const $ = id => document.getElementById(id);
const fallo = e => { $("aviso").textContent = mensajeError(e); };
const nodo = (etiqueta, texto, clase) => Object.assign(document.createElement(etiqueta), { textContent: texto || "", className: clase || "" });
let clientes = [], pararCarta = null;

async function cargarClientes() {
  const q = await getDocs(collection(db, "alcor_tarjetas"));
  clientes = await Promise.all(q.docs.map(async d => {
    const [s, c] = await Promise.all([getDocs(delMes(d.id, "sellos")), getDocs(delMes(d.id, "canjes"))]);
    return { uid: d.id, nombre: d.data().nombre, codigo: d.data().codigo, sellos: s.size, libres: premios(s.size, c.size) };
  }));
  pintarClientes();
}

function pintarClientes() {
  $("n-clientes").textContent = clientes.length;
  $("n-sellos").textContent = clientes.reduce((t, c) => t + c.sellos, 0);
  $("n-premios").textContent = clientes.reduce((t, c) => t + c.libres, 0);
  const q = $("codigo").value.trim().toLowerCase();
  const lista = clientes.filter(c => (c.codigo + " " + c.nombre).toLowerCase().includes(q)).sort((a, b) => b.sellos - a.sellos);
  // Los nombres los escribe el cliente: se insertan siempre como texto, nunca como HTML.
  $("clientes").replaceChildren(...lista.map(c => {
    const fila = nodo("div", "", "fila"), datos = nodo("span", c.nombre);
    datos.append(nodo("small", `${c.codigo} · ${c.sellos} sellos en ${mes} · ${c.libres} gratis`));
    const boton = (texto, coleccion, clase) => {
      const b = nodo("button", texto, clase);
      b.type = "button";
      b.onclick = async () => {
        b.disabled = true;
        try { await addDoc(sub(c.uid, coleccion), { creado: serverTimestamp() }); await cargarClientes(); }
        catch (e) { fallo(e); b.disabled = false; }
      };
      return b;
    };
    fila.append(datos, boton("Poner sello", "sellos"));
    if (c.libres) fila.append(boton("Canjear plato", "canjes", "claro"));
    return fila;
  }));
  if (!lista.length) $("clientes").append(nodo("p", clientes.length ? "Nadie coincide." : "Todavía no hay clientes con cartón."));
}

function pintarCarta(cambios) {
  $("carta").replaceChildren(...Object.entries(PLATOS).map(([id, [categoria, nombre, , base]]) => {
    const c = cambios[id] || {}, fila = nodo("div", "", "fila"), datos = nodo("span", nombre);
    datos.append(nodo("small", categoria));
    const precio = Object.assign(nodo("input"), { type: "number", min: "0", step: "0.1", value: typeof c.precio === "number" ? c.precio : base });
    precio.setAttribute("aria-label", "Precio de " + nombre);
    const agotado = Object.assign(nodo("input"), { type: "checkbox", checked: !!c.agotado });
    const etiqueta = nodo("label");
    etiqueta.append(agotado, "Agotado");
    fila.dataset.id = id;
    const mini = Object.assign(document.createElement("img"), { src: `img/${id}.jpg`, alt: "", loading: "lazy", className: "mini" });
    fila.append(mini, datos, precio, "€", etiqueta);
    return fila;
  }));
}

$("guardar").onclick = async () => {
  const platos = {};
  for (const fila of $("carta").children) {
    const precio = parseFloat(fila.querySelector("[type=number]").value);
    if (!(precio >= 0)) { $("guardado").textContent = "Revisa los precios: hay uno vacío o negativo."; return; }
    platos[fila.dataset.id] = { precio, agotado: fila.querySelector("[type=checkbox]").checked };
  }
  try { await setDoc(cartaDoc, { platos, actualizado: serverTimestamp() }); $("guardado").textContent = "Guardado."; }
  catch (e) { fallo(e); }
};

const acceder = () => { $("aviso").textContent = ""; entrar().catch(fallo); };
const menu = abrir => { $("menu").hidden = !abrir; $("foto").setAttribute("aria-expanded", abrir); };
// Sin sesión, el círculo rojo abre Google; con sesión, abre el menú.
$("foto").onclick = () => auth.currentUser ? menu($("menu").hidden) : acceder();
document.addEventListener("click", e => { if (!e.target.closest(".cuenta")) menu(false); });
document.addEventListener("keydown", e => { if (e.key === "Escape") menu(false); });
$("cambiar").onclick = () => { menu(false); acceder(); };
$("salir").onclick = () => { menu(false); signOut(auth); };

function pintarFoto(u) {
  const b = $("foto");
  b.classList.toggle("sin-sesion", !u);
  b.title = u ? "Sesión iniciada: " + u.email : "Sin sesión · pulsa para entrar con Google";
  b.setAttribute("aria-label", u ? "Menú de la cuenta " + u.email : "Sin sesión: entrar con Google");
  const inicial = u ? u.email[0].toUpperCase() : "";
  b.textContent = inicial;
  if (u && u.photoURL) {
    const img = Object.assign(document.createElement("img"), { alt: "", referrerPolicy: "no-referrer" });
    img.onerror = () => { b.textContent = inicial; };
    img.src = u.photoURL;
    b.replaceChildren(img);
  }
  if (!u) menu(false);
}
$("codigo").oninput = pintarClientes;
$("recargar").onclick = () => cargarClientes().catch(fallo);

onAuthStateChanged(auth, u => {
  const dueno = esDueno(u);
  $("puerta").hidden = dueno;
  $("panel").hidden = !dueno;
  pintarFoto(u);
  $("pista").hidden = !!u;
  $("aviso").textContent = "";
  $("correo").textContent = u ? u.email : "";
  $("quien").textContent = u && !dueno ? `Has entrado como ${u.email}, que no es la cuenta del local.` : "Solo para la cuenta del local.";
  if (pararCarta) { pararCarta(); pararCarta = null; }
  if (!dueno) { clientes = []; $("clientes").replaceChildren(); return; }
  cargarClientes().catch(fallo);
  pararCarta = onSnapshot(cartaDoc, d => pintarCarta((d.data() || {}).platos || {}), e => { pintarCarta({}); fallo(e); });
});
