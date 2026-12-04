import { useState } from 'react'
import Modal from '../../components/ui/Modal'
import Section from '../../components/ui/Section'
import Button from '../../components/ui/Button'
import Spinner from '../../components/ui/Spinner'
import Alert from '../../components/ui/Alert'
import ArticulosDespachoTable from './ArticulosDespachoTable'
import StockUbicacionesTable from './StockUbicacionesTable'
import VentanaUbicaciones from './VentanaUbicaciones'
import ContactoCliente from './ContactoCliente'
import { InfoGeneralSection, DatosTransporteSection } from './SeccionesOrdenDespacho'
import { formInicial, payloadOrden, resumenOrden, totalPallets } from './ordenDespacho'
import { formatNumber } from '../../utils/format'
import { useDisponibleUbicaciones } from './useDisponibleUbicaciones'
import { apiPost } from '../../api'

/**
 * Creación de una orden de despacho desde una OV.
 * articulos: los de getArticulosOrden (ya cargados en el detalle de la OV); las líneas cerradas no se muestran.
 * El disponible de cada artículo es el de la ubicación elegida (se pide al abrir el modal). La tabla de stock por
 * ubicación se abre con "Ver ubicaciones" en una ventana aparte, que se actualiza mientras se escriben las cantidades.
 * usuario: { id, nombre } del primer getOrdenes → se muestra como responsable.
 * transportistas: opciones de transporte inicial/final (de getArticulosOrden, ya cargadas en el detalle de la OV).
 */
export default function ModalOrdenDespacho({ orden, articulos = [], transportistas = [], ubicaciones = [], usuario, onClose, onCreada }) {
  // Transportes y dirección precargados desde la OV (editables). La dirección elegida en la OV se busca en la libreta
  // del cliente; si no está, el select queda vacío y el texto es la dirección de envío por defecto del cliente.
  const direcciones = orden.direcciones ?? []
  const [form, setForm] = useState(() => {
    const elegida = direcciones.find((d) => d.value === orden.direccionId)
    return formInicial({
      direccionId: elegida?.value ?? '',
      direccion: elegida?.texto ?? orden.direccion,
      transporteInicial: orden.transporteInicial,
      transporteFinal: orden.transporteFinal,
      valorDeclarado: orden.valorDeclarado,
    })
  })
  const [cantidades, setCantidades] = useState({})
  const [enviando, setEnviando] = useState(false)
  const [error, setError] = useState(null)
  const [ventanaUbicaciones, setVentanaUbicaciones] = useState(null)

  // Se abre en el click: si se abriera dentro de un efecto, el navegador podría bloquearla.
  const abrirUbicaciones = () => {
    if (ventanaUbicaciones && !ventanaUbicaciones.closed) return ventanaUbicaciones.focus()
    const w = window.open('', 'ubicaciones-despacho', 'popup,width=760,height=520')
    if (!w) return setError('El navegador bloqueó la ventana de ubicaciones: permití ventanas emergentes para NetSuite.')
    setVentanaUbicaciones(w)
  }

  const setCampo = (campo, valor) => setForm((f) => ({ ...f, [campo]: valor }))
  const setCantidad = (id, valor) => setCantidades((c) => ({ ...c, [id]: valor }))

  const disponibles = useDisponibleUbicaciones({
    ovId: orden.id,
    articulos: articulos.filter((a) => !a.cerrada),
    ubicaciones,
    ubicacion: form.ubicacion,
  })

  const { valido } = resumenOrden(form, disponibles.articulos, cantidades)
  // "Completar": las cantidades vacías toman el restante de la línea; lo ya escrito no se toca.
  const completarRestante = () =>
    setCantidades((c) => {
      const nuevas = { ...c }
      for (const a of disponibles.articulos) {
        const vacia = c[a.id] === '' || c[a.id] == null
        if (vacia && a.restante > 0) nuevas[a.id] = String(a.restante)
      }
      return nuevas
    })
  // Pallets de lo que se va escribiendo (cada línea redondeada para arriba).
  const palletsADespachar = totalPallets(disponibles.articulos, (a) => cantidades[a.id])

  const handleGenerar = async () => {
    if (!valido || enviando) return
    setEnviando(true)
    setError(null)
    try {
      const creada = await apiPost('postGenerarOrden', { ovId: orden.id, ...payloadOrden(form, disponibles.articulos, cantidades) })
      onCreada?.(creada)
    } catch (e) {
      setError(e.message)
      setEnviando(false)
    }
  }

  return (
    <Modal
      open
      onClose={enviando ? undefined : onClose}
      title="Creación orden de despacho"
      subtitle={`OV N°: ${orden.numero} · ${orden.cliente}`}
      maxWidth={1440}
      footer={
        <div className="flex w-full flex-wrap items-center justify-between gap-2.5">
          <span className="text-xs text-ns-muted-2">
            Pallets a despachar: <span className="font-semibold text-ns-text">{formatNumber(palletsADespachar)}</span>
          </span>
          <div className="flex gap-2.5">
            <Button size="md" disabled={enviando} onClick={onClose}>Cancelar</Button>
            <Button size="md" variant="primary" disabled={!valido || enviando} onClick={handleGenerar}>
              {enviando && <Spinner size="sm" tone="inverse" label="Generando" />}
              Generar
            </Button>
          </div>
        </div>
      }
    >
      {error && <Alert variant="error" onClose={() => setError(null)}>{error}</Alert>}
      {disponibles.error && (
        <Alert variant="error" onRetry={disponibles.reload}>
          No se pudo calcular el disponible por ubicación: {disponibles.error.message}
        </Alert>
      )}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <ContactoCliente telefono={orden.telefono} email={orden.email} />
        <Button onClick={abrirUbicaciones}>Ver ubicaciones</Button>
      </div>
      {/* Nota de la OV, solo lectura (no se envía: la nota del despacho es la de Información general). */}
      {orden.notaOV && (
        <div className="whitespace-pre-line rounded-[3px] border border-ns-border bg-ns-detail px-3 py-2 text-xs text-ns-text">
          <span className="font-semibold text-ns-muted">Nota OV:</span> {orden.notaOV}
        </div>
      )}
      <div className="flex flex-col gap-3.5">
        <InfoGeneralSection
          form={form}
          onFieldChange={setCampo}
          ubicaciones={disponibles.ubicaciones}
          responsable={usuario?.nombre}
        />
        <DatosTransporteSection
          form={form}
          onFieldChange={setCampo}
          transportistas={transportistas}
          direcciones={direcciones}
          valorDeclaradoSoloLectura
        />
        <Section title="Artículos" headingLevel={3} flush>
          <ArticulosDespachoTable
            articulos={disponibles.articulos}
            cantidades={cantidades}
            onCantidadChange={setCantidad}
            mensajeSinDisponible={disponibles.mensajeSinDisponible}
            restanteDinamico
            mostrarFechaSuministro
            mostrarDescripcion
            onCompletarRestante={completarRestante}
            minWidth={1220}
          />
        </Section>
      </div>

      {ventanaUbicaciones && (
        <VentanaUbicaciones
          ventana={ventanaUbicaciones}
          titulo={`Ubicaciones · OV ${orden.numero}`}
          onCerrar={() => setVentanaUbicaciones(null)}
        >
          <h1 className="m-0 mb-1 text-[17px] font-semibold text-ns-navy">Ubicaciones · OV N°: {orden.numero}</h1>
          <p className="m-0 mb-3 text-xs text-ns-muted-2">Stock disponible por depósito</p>
          <StockUbicacionesTable
            articulos={disponibles.articulos}
            porUbicacion={disponibles.porUbicacion}
            ubicaciones={disponibles.ubicaciones}
            cantidades={cantidades}
            ubicacion={form.ubicacion}
            cargando={disponibles.cargando}
          />
        </VentanaUbicaciones>
      )}
    </Modal>
  )
}
