console.log("JEY FINANZAS funcionando");

// Clave de almacenamiento: debe ser IDENTICA en movimientos.js
const STORAGE_KEY = "jey-finanzas-movimientos";

// lista de movimientos //
let movimientos = [];

// ---------- GUARDAR Y CARGAR ----------

function guardarMovimientos() {
    try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(movimientos));
    } catch (error) {
        console.log("No se pudo guardar en este navegador");
    }
}

function cargarMovimientos() {
    try {
        let datos = localStorage.getItem(STORAGE_KEY);
        if (datos) {
            let lista = JSON.parse(datos);
            if (Array.isArray(lista)) {
                movimientos = lista;
            }
        }
    } catch (error) {
        movimientos = [];
    }
}

// ---------- FUNCION DE AGREGAR MOVIMIENTOS ----------

function agregarMovimiento(tipo, concepto, monto, categoria) {
    let movimiento = {
        tipo: tipo,
        concepto: concepto,
        monto: monto,
        categoria: categoria,
        fecha: fechaDeHoy(),
    };

    movimientos.push(movimiento);
    guardarMovimientos();
}

function fechaDeHoy() {
    let meses = ["Ene", "Feb", "Mar", "Abr", "May", "Jun",
                 "Jul", "Ago", "Sep", "Oct", "Nov", "Dic"];
    let hoy = new Date();
    let dia = String(hoy.getDate()).padStart(2, "0");
    return dia + " " + meses[hoy.getMonth()];
}

// ---------- CALCULOS ----------

function calcularIngresos() {
    let total = 0;
    for (let movimiento of movimientos) {
        if (movimiento.tipo === "ingreso") {
            total = total + movimiento.monto;
        }
    }
    return total;
}

function calcularGastos() {
    let total = 0;
    for (let movimiento of movimientos) {
        if (movimiento.tipo === "gasto") {
            total = total + movimiento.monto;
        }
    }
    return total;
}

function calcularBalance() {
    let ingreso = calcularIngresos();
    let gastos = calcularGastos();

    return ingreso - gastos;
}

function calcularGastosCategoria() {
    let gastoscategoria = {};
    for (let movimiento of movimientos) {
        if (movimiento.tipo === "gasto") {
            if (gastoscategoria[movimiento.categoria]) {
                // CORREGIDO: antes sobrescribia, ahora suma
                gastoscategoria[movimiento.categoria] += movimiento.monto;
            } else {
                gastoscategoria[movimiento.categoria] = movimiento.monto;
            }
        }
    }
    return gastoscategoria;
}

// ---------- MOSTRAR EN PANTALLA ----------

function formatearMonto(valor) {
    return "$" + Math.round(valor).toLocaleString("es-CO");
}

function limpiarTexto(texto) {
    let div = document.createElement("div");
    div.textContent = texto == null ? "" : String(texto);
    return div.innerHTML;
}

function mostrarTodo() {
    mostrarTarjetas();
    mostrarHistorial();
    mostrarCategorias();
    mostrarBarraUso();
}

function mostrarTarjetas() {
    document.getElementById("total-ingresos").textContent = formatearMonto(calcularIngresos());
    document.getElementById("total-gastos").textContent = formatearMonto(calcularGastos());
    document.getElementById("total-balance").textContent = formatearMonto(calcularBalance());
}

function mostrarHistorial() {
    let cuerpo = document.getElementById("historial-body");
    let vacio = document.getElementById("historial-empty");

    cuerpo.innerHTML = "";

    if (movimientos.length === 0) {
        if (vacio) vacio.hidden = false;
        return;
    }
    if (vacio) vacio.hidden = true;

    // los mas recientes primero
    let lista = movimientos.slice().reverse();

    for (let movimiento of lista) {
        let esIngreso = movimiento.tipo === "ingreso";
        let signo = esIngreso ? "+" : "−";
        let clase = esIngreso ? "amount-positive" : "amount-negative";

        let fila = document.createElement("tr");
        fila.innerHTML =
            "<td>" + limpiarTexto(movimiento.concepto) + "</td>" +
            "<td>" + limpiarTexto(movimiento.categoria) + "</td>" +
            "<td>" + limpiarTexto(movimiento.fecha || "—") + "</td>" +
            "<td class='" + clase + "'>" + signo + " " + formatearMonto(movimiento.monto) + "</td>";

        cuerpo.appendChild(fila);
    }
}

function mostrarCategorias() {
    let lista = document.getElementById("categoria-list");
    let gastos = calcularGastosCategoria();
    let nombres = Object.keys(gastos);

    lista.innerHTML = "";

    if (nombres.length === 0) {
        let li = document.createElement("li");
        li.className = "category-empty";
        li.textContent = "Aún no hay gastos registrados.";
        lista.appendChild(li);
        return;
    }

    // de mayor a menor
    nombres.sort(function (a, b) {
        return gastos[b] - gastos[a];
    });

    for (let nombre of nombres) {
        let li = document.createElement("li");
        li.innerHTML =
            "<span class='category-name'>" + limpiarTexto(nombre) + "</span>" +
            "<span class='category-amount'>" + formatearMonto(gastos[nombre]) + "</span>";
        lista.appendChild(li);
    }
}

function mostrarBarraUso() {
    let ingresos = calcularIngresos();
    let gastos = calcularGastos();

    let texto = document.getElementById("usage-text");
    let barra = document.getElementById("usage-fill");
    let disponible = document.getElementById("usage-available");

    if (ingresos <= 0) {
        texto.textContent = "Aún no hay ingresos registrados este mes.";
        barra.style.width = "0%";
        disponible.textContent = "Disponible: 0%";
        return;
    }

    let usado = Math.min(100, (gastos / ingresos) * 100);
    let libre = Math.max(0, 100 - usado);

    texto.textContent = "Has gastado el " + usado.toFixed(1) + "% de tus ingresos.";
    barra.style.width = usado.toFixed(1) + "%";
    disponible.textContent = "Disponible: " + libre.toFixed(1) + "%";
}

// ---------- SALUDO ----------

const NAME_KEY = "jey-finanzas-nombre";

function mostrarSaludo() {
    let titulo = document.getElementById("greeting-title");
    if (!titulo) return;

    let nombre = localStorage.getItem(NAME_KEY);

    if (!nombre) {
        nombre = prompt("¿Cómo te llamas?", "");
        if (nombre && nombre.trim()) {
            nombre = nombre.trim();
            localStorage.setItem(NAME_KEY, nombre);
        } else {
            nombre = null;
        }
    }

    titulo.textContent = nombre ? "Hola, " + nombre : "Hola";
}

// ---------- FORMULARIO ----------

let formulario = document.getElementById("movimiento-form");

formulario.addEventListener("submit", function (evento) {
    evento.preventDefault();

    let concepto = document.getElementById("concepto").value.trim();
    let monto = parseFloat(document.getElementById("monto").value);
    let tipo = document.getElementById("tipo").value;
    let categoria = document.getElementById("categoria").value;

    if (concepto === "" || isNaN(monto) || monto <= 0) {
        return;
    }

    agregarMovimiento(tipo, concepto, monto, categoria);
    mostrarTodo();

    formulario.reset();
    document.getElementById("tipo").value = "gasto";
    document.getElementById("concepto").focus();
});

// ---------- INICIO ----------

cargarMovimientos();
mostrarSaludo();
mostrarTodo();