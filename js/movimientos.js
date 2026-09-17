(function () {
  // OJO: esta clave debe ser EXACTAMENTE la misma que usan en finanzas.js
  const STORAGE_KEY = 'jey-finanzas-movimientos';

  let movimientos = [];
  let filtroTipo = 'todos';       // todos | ingreso | gasto
  let filtroCategoria = 'todas';  // 'todas' o el nombre exacto de una categoría
  let busqueda = '';
  let ordenColumna = null;        // 'concepto' | 'categoria' | 'fecha' | 'monto'
  let ordenDireccion = 'asc';     // 'asc' | 'desc'
  let filaEditando = null;        // índice de la fila que está en modo edición (o null)

  const movBody = document.getElementById('mov-body');
  const movEmpty = document.getElementById('mov-empty');
  const buscador = document.getElementById('buscador');
  const selectCategoria = document.getElementById('filtro-categoria');

  // ---------- CARGAR / GUARDAR ----------

  function cargar() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      movimientos = Array.isArray(parsed) ? parsed : [];
    } catch (err) {
      movimientos = [];
    }
  }

  function guardar() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(movimientos));
    } catch (err) {
      // si no hay almacenamiento, seguimos solo en memoria
    }
  }

  const formatCurrency = (value) => '$' + Math.round(value).toLocaleString('es-CO');

  function escapeHtml(str) {
    const div = document.createElement('div');
    div.textContent = str == null ? '' : String(str);
    return div.innerHTML;
  }

  // Lista fija de categorías (la misma que usan en el formulario de Inicio)
  const CATEGORIAS = ['Alimentación', 'Transporte', 'Compras', 'Vivienda', 'Trabajo', 'Otros'];

  function opcionesCategoria(seleccionada) {
    return CATEGORIAS.map(
      (c) => '<option value="' + c + '"' + (c === seleccionada ? ' selected' : '') + '>' + c + '</option>'
    ).join('');
  }

  // ---------- LLENAR EL SELECT DE FILTRO DE CATEGORÍA ----------
  // Solo muestra categorías que realmente tengan movimientos, para no llenar
  // el desplegable de opciones vacías.
  function actualizarSelectCategorias() {
    const categoriasUsadas = Array.from(new Set(movimientos.map((m) => m.categoria))).sort();
    const valorPrevio = selectCategoria.value;

    selectCategoria.innerHTML = '<option value="todas">Todas las categorías</option>' +
      categoriasUsadas.map((c) => '<option value="' + escapeHtml(c) + '">' + escapeHtml(c) + '</option>').join('');

    // si la categoría que tenía seleccionada todavía existe, la conserva
    if (categoriasUsadas.includes(valorPrevio)) {
      selectCategoria.value = valorPrevio;
    } else {
      filtroCategoria = 'todas';
    }
  }

  // ---------- ESTADÍSTICAS ----------

  function actualizarEstadisticas() {
    const gastos = movimientos.filter((m) => m.tipo === 'gasto');

    // Categoría con más gasto acumulado
    const porCategoria = {};
    gastos.forEach((m) => {
      porCategoria[m.categoria] = (porCategoria[m.categoria] || 0) + Number(m.monto || 0);
    });
    const categorias = Object.keys(porCategoria);
    let topCategoria = '—';
    if (categorias.length > 0) {
      topCategoria = categorias.reduce((a, b) => (porCategoria[a] > porCategoria[b] ? a : b));
      topCategoria += ' (' + formatCurrency(porCategoria[topCategoria]) + ')';
    }
    document.getElementById('stat-top-categoria').textContent = topCategoria;

    // Gasto promedio por movimiento de tipo gasto
    const totalGastos = gastos.reduce((s, m) => s + Number(m.monto || 0), 0);
    const promedio = gastos.length > 0 ? totalGastos / gastos.length : 0;
    document.getElementById('stat-promedio').textContent = formatCurrency(promedio);

    // Movimiento con el monto más alto (ingreso o gasto)
    let mayor = null;
    movimientos.forEach((m) => {
      if (!mayor || Number(m.monto || 0) > Number(mayor.monto || 0)) mayor = m;
    });
    document.getElementById('stat-mayor').textContent = mayor
      ? mayor.concepto + ' — ' + formatCurrency(mayor.monto)
      : '—';
  }

  // ---------- ORDENAR ----------

  function ordenarVisibles(lista) {
    if (!ordenColumna) return lista;

    const factor = ordenDireccion === 'asc' ? 1 : -1;

    return lista.slice().sort((a, b) => {
      let valorA = a.mov[ordenColumna];
      let valorB = b.mov[ordenColumna];

      if (ordenColumna === 'monto') {
        valorA = Number(valorA || 0);
        valorB = Number(valorB || 0);
        return (valorA - valorB) * factor;
      }

      // texto: comparación simple ignorando mayúsculas
      valorA = String(valorA || '').toLowerCase();
      valorB = String(valorB || '').toLowerCase();
      if (valorA < valorB) return -1 * factor;
      if (valorA > valorB) return 1 * factor;
      return 0;
    });
  }

  function actualizarIconosOrden() {
    document.querySelectorAll('.ordenable').forEach((th) => {
      const icono = th.querySelector('.orden-icono');
      if (th.dataset.orden === ordenColumna) {
        icono.textContent = ordenDireccion === 'asc' ? '▲' : '▼';
      } else {
        icono.textContent = '';
      }
    });
  }

  // ---------- RENDER PRINCIPAL ----------

  function render() {
    actualizarSelectCategorias();
    actualizarEstadisticas();
    actualizarIconosOrden();

    const ingresos = movimientos
      .filter((m) => m.tipo === 'ingreso')
      .reduce((s, m) => s + Number(m.monto || 0), 0);

    const gastos = movimientos
      .filter((m) => m.tipo === 'gasto')
      .reduce((s, m) => s + Number(m.monto || 0), 0);

    document.getElementById('mov-ingresos').textContent = formatCurrency(ingresos);
    document.getElementById('mov-gastos').textContent = formatCurrency(gastos);
    document.getElementById('mov-balance').textContent = formatCurrency(ingresos - gastos);

    document.getElementById('count-ingresos').textContent =
      movimientos.filter((m) => m.tipo === 'ingreso').length;
    document.getElementById('count-gastos').textContent =
      movimientos.filter((m) => m.tipo === 'gasto').length;
    document.getElementById('count-total').textContent = movimientos.length;

    const texto = busqueda.toLowerCase().trim();

    let visibles = movimientos
      .map((m, i) => ({ mov: m, index: i }))
      .filter((item) => filtroTipo === 'todos' || item.mov.tipo === filtroTipo)
      .filter((item) => filtroCategoria === 'todas' || item.mov.categoria === filtroCategoria)
      .filter((item) => {
        if (!texto) return true;
        const concepto = String(item.mov.concepto || '').toLowerCase();
        const categoria = String(item.mov.categoria || '').toLowerCase();
        return concepto.includes(texto) || categoria.includes(texto);
      });

    // si el usuario eligió una columna, ordena por ahí; si no, los más recientes primero
    visibles = ordenColumna ? ordenarVisibles(visibles) : visibles.slice().reverse();

    movBody.innerHTML = '';

    if (visibles.length === 0) {
      movEmpty.hidden = false;
      return;
    }
    movEmpty.hidden = true;

    visibles.forEach((item) => {
      const fila = item.index === filaEditando
        ? construirFilaEdicion(item)
        : construirFilaNormal(item);
      movBody.appendChild(fila);
    });
  }

  function construirFilaNormal(item) {
    const m = item.mov;
    const esIngreso = m.tipo === 'ingreso';
    const signo = esIngreso ? '+' : '−';
    const clase = esIngreso ? 'amount-positive' : 'amount-negative';
    const badge = esIngreso ? 'badge-income' : 'badge-expense';

    const tr = document.createElement('tr');
    tr.innerHTML =
      '<td>' + escapeHtml(m.concepto) + '</td>' +
      '<td>' + escapeHtml(m.categoria) + '</td>' +
      '<td>' + escapeHtml(m.fecha || '—') + '</td>' +
      '<td><span class="badge ' + badge + '">' + (esIngreso ? 'Ingreso' : 'Gasto') + '</span></td>' +
      '<td class="' + clase + '">' + signo + ' ' + formatCurrency(Number(m.monto || 0)) + '</td>' +
      '<td class="acciones-cell">' +
        '<button class="btn-icon btn-edit" data-index="' + item.index + '" title="Editar">✎</button>' +
        '<button class="btn-icon btn-delete" data-index="' + item.index + '" title="Eliminar">✕</button>' +
      '</td>';
    return tr;
  }

  // Convierte la fila en un mini-formulario editable, reusando el mismo
  // <tr> para que no "salte" visualmente en la tabla.
  function construirFilaEdicion(item) {
    const m = item.mov;
    const tr = document.createElement('tr');
    tr.className = 'fila-edicion';
    tr.innerHTML =
      '<td><input type="text" class="edit-concepto" value="' + escapeHtml(m.concepto) + '"></td>' +
      '<td><select class="edit-categoria">' + opcionesCategoria(m.categoria) + '</select></td>' +
      '<td>' + escapeHtml(m.fecha || '—') + '</td>' +
      '<td>' +
        '<select class="edit-tipo">' +
          '<option value="gasto"' + (m.tipo === 'gasto' ? ' selected' : '') + '>Gasto</option>' +
          '<option value="ingreso"' + (m.tipo === 'ingreso' ? ' selected' : '') + '>Ingreso</option>' +
        '</select>' +
      '</td>' +
      '<td><input type="number" class="edit-monto" min="0" step="1" value="' + Number(m.monto || 0) + '"></td>' +
      '<td class="acciones-cell">' +
        '<button class="btn-icon btn-save" data-index="' + item.index + '" title="Guardar">✓</button>' +
        '<button class="btn-icon btn-cancel" data-index="' + item.index + '" title="Cancelar">✕</button>' +
      '</td>';
    return tr;
  }

  // ---------- EVENTOS DE LA TABLA (editar / guardar / cancelar / borrar) ----------

  movBody.addEventListener('click', function (e) {
    const btn = e.target.closest('button');
    if (!btn) return;
    const index = parseInt(btn.dataset.index, 10);
    if (isNaN(index)) return;

    if (btn.classList.contains('btn-edit')) {
      filaEditando = index;
      render();
    }

    if (btn.classList.contains('btn-cancel')) {
      filaEditando = null;
      render();
    }

    if (btn.classList.contains('btn-delete')) {
      if (!confirm('¿Eliminar este movimiento?')) return;
      movimientos.splice(index, 1);
      filaEditando = null;
      guardar();
      render();
    }

    if (btn.classList.contains('btn-save')) {
      const fila = btn.closest('tr');
      const concepto = fila.querySelector('.edit-concepto').value.trim();
      const monto = parseFloat(fila.querySelector('.edit-monto').value);
      const tipo = fila.querySelector('.edit-tipo').value;
      const categoria = fila.querySelector('.edit-categoria').value;

      if (!concepto || isNaN(monto) || monto <= 0) {
        alert('Revisa el concepto y el monto antes de guardar.');
        return;
      }

      movimientos[index] = Object.assign({}, movimientos[index], {
        concepto: concepto,
        monto: monto,
        tipo: tipo,
        categoria: categoria,
      });

      filaEditando = null;
      guardar();
      render();
    }
  });

  // ---------- ORDENAR AL HACER CLIC EN UN ENCABEZADO ----------

  document.querySelectorAll('.ordenable').forEach((th) => {
    th.addEventListener('click', function () {
      const columna = th.dataset.orden;
      if (ordenColumna === columna) {
        // si ya estaba ordenando por esta columna, invierte la dirección
        ordenDireccion = ordenDireccion === 'asc' ? 'desc' : 'asc';
      } else {
        ordenColumna = columna;
        ordenDireccion = 'asc';
      }
      render();
    });
  });

  // ---------- FILTROS DE TIPO ----------

  const filterBtns = document.querySelectorAll('.filter-btn');
  filterBtns.forEach((btn) => {
    btn.addEventListener('click', function () {
      filterBtns.forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      filtroTipo = btn.dataset.filtro;
      render();
    });
  });

  // ---------- FILTRO DE CATEGORÍA ----------

  selectCategoria.addEventListener('change', function () {
    filtroCategoria = selectCategoria.value;
    render();
  });

  // ---------- BUSCADOR ----------

  buscador.addEventListener('input', function () {
    busqueda = buscador.value;
    render();
  });

  // ---------- EXPORTAR A CSV ----------
  // Genera un archivo separado por PUNTO Y COMA (;) en vez de coma.
  // El Excel en español usa la coma como separador decimal, así que
  // espera ";" entre columnas — si usamos "," todo cae en una sola celda.

  document.getElementById('btn-exportar').addEventListener('click', function () {
    if (movimientos.length === 0) {
      alert('No hay movimientos para exportar.');
      return;
    }

    const SEP = ';';

    // Envuelve en comillas solo el texto (por si tiene tildes, comas, etc.)
    function celdaTexto(valor) {
      return '"' + String(valor == null ? '' : valor).replace(/"/g, '""') + '"';
    }

    const encabezado = ['Concepto', 'Categoria', 'Fecha', 'Tipo', 'Monto']
      .map(celdaTexto)
      .join(SEP);

    const filas = movimientos.map((m) =>
      [
        celdaTexto(m.concepto),
        celdaTexto(m.categoria),
        celdaTexto(m.fecha),
        celdaTexto(m.tipo === 'ingreso' ? 'Ingreso' : 'Gasto'),
        Number(m.monto || 0), // sin comillas: Excel lo reconoce como número, no como texto
      ].join(SEP)
    );

    const contenido = [encabezado].concat(filas).join('\r\n');
    // El "\ufeff" (BOM) le indica a Excel que el archivo está en UTF-8,
    // así las tildes y la ñ se ven bien en vez de salir como símbolos raros.
    const blob = new Blob(['\ufeff' + contenido], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);

    const enlace = document.createElement('a');
    enlace.href = url;
    enlace.download = 'jey-finanzas-movimientos.csv';
    enlace.click();

    URL.revokeObjectURL(url);
  });

  // ---------- INICIO ----------

  cargar();
  render();
})();