/** Lógica de la orden de despacho (sin UI). La usan el modal de creación y el detalle de despacho. */

const esVacio = (raw) => raw === '' || raw == null

/** Solo enteros ≥ 0: se puede despachar más que lo pendiente de la OV y aunque no haya stock en la ubicación. */
export function cantidadInvalida(articulo, raw) {
  if (esVacio(raw)) return false
  const n = Number(raw)
  return !Number.isInteger(n) || n < 0
}

/** Aviso (no bloquea): la cantidad escrita supera lo pendiente de la OV. */
export const superaRestante = (articulo, raw) => !esVacio(raw) && Number(raw) > articulo.restante

const dosDecimales = (n) => Math.round(n * 100) / 100

/** Pallets de una cantidad: cantidad / bultos por pallet, con 2 decimales. Sin bultos por pallet → null. */
export function pallets(cantidad, bultosPorPallet) {
  const bultos = Number(bultosPorPallet)
  if (!(bultos > 0)) return null
  const n = Number(cantidad)
  return Number.isFinite(n) && n > 0 ? dosDecimales(n / bultos) : 0
}

/** Suma de pallets de las líneas (2 decimales); las líneas sin bultos por pallet no suman. */
export function totalPallets(articulos, cantidadDe) {
  return dosDecimales(articulos.reduce((acc, a) => acc + (pallets(cantidadDe(a), a.bultosPorPallet) ?? 0), 0))
}

export function totalADespachar(articulos, cantidades) {
  return articulos.reduce((acc, a) => {
    const raw = cantidades[a.id]
    if (esVacio(raw) || cantidadInvalida(a, raw)) return acc
    return acc + Number(raw)
  }, 0)
}

/** Valor declarado y flete por posición: opcionales; si vienen, número ≥ 0. */
export function valorDeclaradoInvalido(raw) {
  if (esVacio(raw)) return false
  const n = Number(raw)
  return !Number.isFinite(n) || n < 0
}

/**
 * Total, errores y si se puede confirmar (Generar / Guardar).
 * El responsable no se valida: lo pone el servidor con el usuario actual.
 */
export function resumenOrden(form, articulos, cantidades) {
  const total = totalADespachar(articulos, cantidades)
  const hayErrores = articulos.some((a) => cantidadInvalida(a, cantidades[a.id])) || valorDeclaradoInvalido(form.valorDeclarado)
    || valorDeclaradoInvalido(form.fleteXPosicion)
  const valido = Boolean(form.fecha && form.ubicacion) && total > 0 && !hayErrores
  return { total, hayErrores, valido }
}

/** Body para postGenerarOrden / postGuardarDespacho: campos del formulario + artículos con cantidad > 0. */
export function payloadOrden(form, articulos, cantidades) {
  return {
    fecha: form.fecha,
    nota: form.nota,
    ubicacion: form.ubicacion,
    transporteInicial: form.transporteInicial,
    transporteFinal: form.transporteFinal,
    valorDeclarado: form.valorDeclarado,
    fleteXPosicion: form.fleteXPosicion,
    direccion: form.direccion,
    depositoIntermedio: form.depositoIntermedio,
    articulos: articulos
      .filter((a) => Number(cantidades[a.id]) > 0)
      .map((a) => ({ uniqueId: a.uniqueId, item: a.item, lineaOv: a.lineaOv, cantidad: Number(cantidades[a.id]) })),
  }
}

/** Fecha de hoy en formato YYYY-MM-DD (hora local), para inputs type="date". */
export function hoyISO() {
  const d = new Date()
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10)
}

const CAMPOS = ['fecha', 'nota', 'ubicacion', 'transporteInicial', 'transporteFinal', 'valorDeclarado', 'fleteXPosicion', 'direccionId', 'direccion', 'depositoIntermedio']

/**
 * Formulario vacío (fecha = hoy) pisado con los valores que vengan. Todo queda como texto (los ids de los selects
 * se comparan contra el value de las opciones, que es string).
 */
export function formInicial(valores = {}) {
  const form = {
    fecha: hoyISO(),
    nota: '',
    ubicacion: '',
    transporteInicial: '',
    transporteFinal: '',
    valorDeclarado: '',
    fleteXPosicion: '',
    direccionId: '', // solo para el select de dirección al crear (no se envía: se guarda el texto)
    direccion: '',
    depositoIntermedio: '', // 'inicial' | 'final' | '': transportista usado como depósito intermedio
  }
  for (const campo of CAMPOS) {
    if (valores[campo] != null) form[campo] = String(valores[campo])
  }
  return form
}

/**
 * Formulario a partir de un despacho de getDetalleDespacho.
 * El depósito intermedio se guarda como texto (dirección): el radio se marca comparándolo con la dirección del
 * transporte inicial y del final; si no coincide con ninguna, queda sin marcar.
 */
export function formDesdeDespacho(despacho) {
  const direccionDe = (id) => (despacho.transportistas ?? []).find((t) => t.value === String(id ?? ''))?.descripcion
  const deposito = despacho.depositoTraspaso
  return formInicial({
    depositoIntermedio: !deposito ? ''
      : deposito === direccionDe(despacho.transporteInicial) ? 'inicial'
      : deposito === direccionDe(despacho.transporteFinal) ? 'final'
      : '',
    fecha: despacho.fecha,
    nota: despacho.nota ?? '',
    ubicacion: despacho.ubicacionId != null ? String(despacho.ubicacionId) : '',
    transporteInicial: despacho.transporteInicial ?? '',
    transporteFinal: despacho.transporteFinal ?? '',
    valorDeclarado: despacho.valorDeclarado ?? '',
    fleteXPosicion: despacho.fleteXPosicion ?? '',
    direccion: despacho.direccion ?? '',
  })
}

/** { [articuloId]: '150' } a partir de articulos[].cantidad (para editar un despacho existente). */
export function cantidadesIniciales(articulos = []) {
  return Object.fromEntries(
    articulos.filter((a) => a.cantidad != null).map((a) => [a.id, String(a.cantidad)]),
  )
}

/**
 * Artículos de un despacho preparados para editar, con el restante real de la OV en este momento
 * (lineasOV = getArticulosOrden().articulos; null mientras carga → restante 0).
 * restante = restante libre de la línea + lo guardado en este despacho (ya está dentro del comprometido),
 * o sea, lo máximo que puede tener esta línea en el despacho (antes de mirar el disponible).
 * Una línea que ya no está en la OV (completada por otro lado) cuenta con restante libre 0.
 */
export function articulosParaEditar(articulos, lineasOV) {
  if (!lineasOV) return articulos.map((a) => ({ ...a, restante: 0 }))
  const libre = new Map(lineasOV.map((l) => [String(l.uniqueId), Number(l.restante) || 0]))
  return articulos.map((a) => ({ ...a, restante: (libre.get(String(a.uniqueId)) ?? 0) + (Number(a.cantidad) || 0) }))
}

/** Restante que queda en la línea con la cantidad que se está escribiendo (nunca negativo). */
export function restanteConCantidad(articulo, raw) {
  const n = Number(raw)
  return Math.max(0, articulo.restante - (Number.isFinite(n) && n > 0 ? n : 0))
}

/*
 * Disponible por ubicación. porUbicacion viene de getDisponibleUbicaciones:
 * { [ubicacionId]: { [lineaOv]: disponible } } (unidad de venta; las ubicaciones sin stock no vienen).
 */

/** Artículos con el disponible de la ubicación elegida (0 si no hay ubicación o no hay stock ahí). */
export function conDisponibleEnUbicacion(articulos, porUbicacion, ubicacion) {
  const enUbicacion = (ubicacion && porUbicacion?.[ubicacion]) || {}
  return articulos.map((a) => ({ ...a, disponible: enUbicacion[a.lineaOv] ?? 0 }))
}

/**
 * Tabla de stock por ubicación. productos: las columnas, uno por artículo (aunque esté en varias líneas, el stock es
 * por artículo). filas: primero la de Pendiente OV (restante de las líneas de cada artículo), después una por
 * ubicación con el disponible de cada artículo y al final la de Total (por artículo).
 * alcanza = la ubicación tiene disponible para todo lo pendiente (antes de descontar lo escrito).
 * En la ubicación elegida descuenta lo que se escribió en las líneas de cada artículo (nunca negativo);
 * excedido[item] = se escribió más de lo disponible ahí.
 */
export function stockPorUbicacion(articulos, porUbicacion, ubicaciones, cantidades, ubicacion) {
  const porItem = new Map()
  for (const a of articulos) {
    if (!porItem.has(a.item)) porItem.set(a.item, { id: a.item, nombre: a.nombre, lineaOv: a.lineaOv, escrito: 0, pendiente: 0 })
    const producto = porItem.get(a.item)
    producto.pendiente += Number(a.restante) || 0
    const n = Number(cantidades[a.id])
    if (Number.isFinite(n) && n > 0) producto.escrito += n
  }
  const productos = [...porItem.values()]

  const pendiente = { id: 'pendiente', nombre: 'Pendiente OV', esPendiente: true, porProducto: {}, excedido: {} }
  for (const p of productos) pendiente.porProducto[p.id] = p.pendiente

  const total = { id: 'total', nombre: 'Total', esTotal: true, porProducto: {}, excedido: {} }
  const filas = ubicaciones.map((u) => {
    const elegida = Boolean(ubicacion) && String(u.value) === String(ubicacion)
    const fila = { id: u.value, nombre: u.label, elegida, alcanza: true, porProducto: {}, excedido: {} }
    for (const { id, lineaOv, escrito, pendiente: falta } of productos) {
      let disponible = porUbicacion?.[u.value]?.[lineaOv] ?? 0
      if (disponible < falta) fila.alcanza = false
      if (elegida) {
        fila.excedido[id] = escrito > disponible
        disponible = Math.max(0, disponible - escrito)
      }
      fila.porProducto[id] = disponible
      total.porProducto[id] = (total.porProducto[id] ?? 0) + disponible
    }
    return fila
  })

  return { productos, filas: [pendiente, ...filas, total] }
}
