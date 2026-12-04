import Button from '../../components/ui/Button'
import Badge from '../../components/ui/Badge'
import Field from '../../components/ui/Field'
import AsyncContent from '../../components/ui/AsyncContent'
import ArticulosOVTable from './ArticulosOVTable'
import ContactoCliente from './ContactoCliente'
import { totalPallets } from './ordenDespacho'
import { apiGet } from '../../api'
import { useRequest } from '../../hooks/useRequest'
import { formatDate, formatNumber } from '../../utils/format'

/**
 * Detalle de una OV: pide sus artículos y los datos del cliente al expandirse y se los pasa al modal al tocar
 * "Generar orden" (dirección y transportes del cliente van dentro de la orden para precargar el formulario).
 */
export default function DetalleOV({ orden, onGenerarOrden }) {
  const detalle = useRequest((signal) => apiGet('getArticulosOrden', { ovId: orden.id }, signal), [orden.id])
  const articulos = detalle.data?.articulos ?? []
  const hayPendientes = articulos.some((a) => !a.cerrada && a.restante > 0)
  // Pallets de lo restante de las líneas abiertas (las cerradas no se despachan).
  const palletsRestantes = totalPallets(articulos.filter((a) => !a.cerrada), (a) => a.restante)

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex flex-col gap-1.5">
          <div className="flex flex-wrap items-baseline gap-x-3">
            <span className="text-[15px] font-bold text-ns-navy">OV N° {orden.numero}</span>
            <span className="text-[13px] font-semibold text-ns-text">{orden.cliente}</span>
          </div>
          <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1 text-xs text-ns-muted-2">
            <span>
              <span className="font-semibold text-ns-muted">Subsidiaria:</span> {orden.subsidiaria || '—'}
            </span>
            <span>
              <span className="font-semibold text-ns-muted">Próxima entrega:</span> {formatDate(orden.fecha) || '—'}
            </span>
            {detalle.data && (
              <ContactoCliente telefono={detalle.data.cliente?.telefono} email={detalle.data.cliente?.email} />
            )}
          </div>
          {detalle.data?.cliente?.notaOV && (
            <p className="m-0 whitespace-pre-line text-xs text-ns-text">
              <span className="font-semibold text-ns-muted">Nota OV:</span> {detalle.data.cliente.notaOV}
            </p>
          )}
        </div>
        <Button
          variant="primary"
          disabled={detalle.loading || !hayPendientes}
          title={!detalle.loading && !hayPendientes ? 'No quedan artículos pendientes para despachar' : undefined}
          onClick={() => onGenerarOrden?.({ ...orden, ...detalle.data?.cliente }, articulos, detalle.data?.transportistas ?? [])}
        >
          Generar orden
        </Button>
      </div>
      <Field
        label={
          <>
            Artículos
            {detalle.data && (
              <span className="ml-2 border-l border-ns-border-strong pl-2 text-[13px] text-ns-navy">
                Pallets pendientes: <span className="font-bold">{formatNumber(palletsRestantes)}</span>
              </span>
            )}
          </>
        }
      >
        <AsyncContent loading={detalle.loading} error={detalle.error} onRetry={detalle.reload} minHeight={80}>
          <ArticulosOVTable articulos={articulos} conTraslado={orden.conTraslado} />
        </AsyncContent>
      </Field>
    </div>
  )
}
