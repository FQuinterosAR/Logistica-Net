import { apiGet } from '../../api'
import { useRequest } from '../../hooks/useRequest'
import { conDisponibleEnUbicacion } from './ordenDespacho'

/**
 * Disponible por ubicación de los artículos de una OV (getDisponibleUbicaciones), para el formulario
 * de orden de despacho. Devuelve:
 *  - articulos: con el disponible de la `ubicacion` elegida (0 hasta que se elija una)
 *  - porUbicacion: { [ubicacionId]: { [lineaOv]: disponible } } para la tabla de stock (null mientras carga)
 *  - cargando: true mientras se pide el disponible
 *  - mensajeSinDisponible: placeholder para los artículos que no se pueden despachar
 * Con enabled=false devuelve artículos y ubicaciones tal cual (ej. detalle de despacho sin editar).
 * despachoId: al editar un despacho, para que su cantidad no se cuente como reservada.
 */
export function useDisponibleUbicaciones({ ovId, despachoId, articulos, ubicaciones, ubicacion, enabled = true }) {
  const req = useRequest(
    (signal) => apiGet('getDisponibleUbicaciones', { ovId, despachoId }, signal),
    [ovId, despachoId],
    { enabled },
  )

  if (!enabled) {
    return { articulos, ubicaciones, porUbicacion: null, cargando: false, mensajeSinDisponible: undefined, error: null, reload: req.reload }
  }

  const mensajeSinDisponible = req.loading
    ? 'Calculando disponible…'
    : !ubicacion
      ? 'Elegí una ubicación'
      : 'Sin disponible'

  return {
    articulos: conDisponibleEnUbicacion(articulos, req.data, ubicacion),
    ubicaciones,
    porUbicacion: req.data ?? null,
    cargando: req.loading,
    mensajeSinDisponible,
    error: req.error,
    reload: req.reload,
  }
}
