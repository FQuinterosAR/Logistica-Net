import DataList from '../../components/ui/DataList'
import TextLink from '../../components/ui/TextLink'
import Badge from '../../components/ui/Badge'
import DetalleOV from './DetalleOV'
import { formatDate } from '../../utils/format'
import { urlTransaccion } from '../../utils/netsuite'
import { RAPECA } from './adaptadores'

/** Variante del Badge por ID de CUSTOMLIST_RA_ESTADO_COMERCIAL_OV (mismos colores que los estados de remito). */
const VARIANTE_ESTADO_COMERCIAL = { 1: 'neutral', 2: 'warning', 3: 'success', 4: 'info' }

export default function OrdenesVentaList({ ordenes, estadosComerciales = [], onGenerarOrden }) {
  const columns = [
    {
      key: 'link',
      label: 'Link',
      width: '70px',
      render: (o) => <TextLink href={urlTransaccion(o.id)} target="_blank" rel="noreferrer">Ver</TextLink>,
    },
    { key: 'numero', label: 'Número', width: 'minmax(140px, 1fr)', sortable: true },
    {
      key: 'estadoComercial',
      label: 'Estado comercial',
      width: '220px',
      // OV de Rapeca: badge con el estado, o "—" si no tiene. Resto: vacío.
      render: (o) => {
        if (String(o.subsidiariaId) !== RAPECA) return null
        if (o.estadoComercial == null || o.estadoComercial === '') return <span className="text-ns-placeholder">—</span>
        const id = String(o.estadoComercial)
        const label = estadosComerciales.find((s) => s.value === id)?.label ?? id
        return <Badge variant={VARIANTE_ESTADO_COMERCIAL[id]}>{label}</Badge>
      },
    },
    { key: 'fecha', label: 'Próxima fecha de entrega', width: 'minmax(120px, 1fr)', sortable: true, render: (o) => formatDate(o.fecha) },
    { key: 'cliente', label: 'Cliente', width: 'minmax(200px, 2fr)' },
    { key: 'subsidiaria', label: 'Subsidiaria', width: 'minmax(160px, 1fr)', sortable: true },
  ]

  return (
    <DataList
      columns={columns}
      rows={ordenes}
      renderExpanded={(o) => <DetalleOV orden={o} onGenerarOrden={onGenerarOrden} />}
      expandLabel="Ver detalle de la OV"
      emptyText="No hay órdenes de venta para despachar"
    />
  )
}
