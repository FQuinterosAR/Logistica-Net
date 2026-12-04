import DataList from '../../components/ui/DataList'
import { formatNumber } from '../../utils/format'
import { stockPorUbicacion } from './ordenDespacho'

/**
 * Stock disponible de los artículos de la OV (columnas) en cada ubicación (filas): arriba lo pendiente de la OV y
 * abajo una fila de Total por artículo. Las ubicaciones que tienen disponible para todo lo pendiente van en
 * verde y las que no, en rojo. La elegida se resalta en azul y descuenta lo que se va escribiendo en las cantidades
 * (solo visual: no cambia lo que se envía ni las validaciones).
 */
export default function StockUbicacionesTable({ articulos, porUbicacion, ubicaciones, cantidades, ubicacion, cargando }) {
  if (cargando) return <div className="p-4 text-center text-ns-muted-2">Calculando disponible…</div>

  const { productos, filas } = stockPorUbicacion(articulos, porUbicacion, ubicaciones, cantidades, ubicacion)

  // Fondo de toda la fila (las celdas cubren el alto de la fila). La elegida pisa al rojo de "no alcanza".
  const fondo = (f) => {
    if (f.esPendiente) return 'self-stretch bg-ns-warning-bg font-bold text-ns-warning'
    if (f.esTotal) return 'self-stretch bg-ns-section font-bold text-ns-text'
    if (f.elegida) return 'self-stretch bg-ns-row-open font-bold text-ns-blue-dark'
    if (!f.alcanza) return 'self-stretch bg-ns-danger-bg text-ns-danger'
    return 'self-stretch bg-ns-success-bg text-ns-success'
  }

  const columns = [
    {
      key: 'nombre',
      label: 'Ubicación',
      width: 'minmax(180px, 2fr)',
      className: fondo,
    },
    ...productos.map((p) => ({
      key: `p${p.id}`,
      label: p.nombre,
      width: 'minmax(110px, 1fr)',
      align: 'right',
      render: (f) => formatNumber(f.porProducto[p.id]),
      // En la elegida, la celda donde se escribió de más va con el rojo de la tabla (se distingue dentro del azul).
      className: (f) => {
        if (f.excedido[p.id]) return 'self-stretch bg-ns-danger-bg font-bold text-ns-danger'
        if (f.esTotal && f.porProducto[p.id] === 0) return 'self-stretch bg-ns-section font-bold text-ns-danger'
        return fondo(f)
      },
    })),
  ]

  return (
    <DataList
      columns={columns}
      rows={filas}
      minWidth={180 + productos.length * 110}
      headerClassName="bg-ns-header text-ns-text"
      dense
      emptyText="No hay ubicaciones de despacho"
    />
  )
}
