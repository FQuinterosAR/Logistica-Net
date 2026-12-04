import { useId } from 'react'
import Section from '../../components/ui/Section'
import FieldGrid from '../../components/ui/FieldGrid'
import Field from '../../components/ui/Field'
import DateField from '../../components/ui/DateField'
import TextField from '../../components/ui/TextField'
import SelectField from '../../components/ui/SelectField'
import { textareaClass } from '../../components/ui/styles'

/*
 * Secciones del formulario de orden de despacho.
 * Se usan en el modal de creación (editables, abiertas) y en el detalle de un despacho
 * (solo lectura hasta "Editar", compactas y cerradas).
 */

/** responsable: nombre a mostrar (siempre solo lectura; lo pone el servidor con el usuario actual). */
export function InfoGeneralSection({ form, onFieldChange, ubicaciones = [], responsable = '', readOnly = false, compact = false, defaultOpen = true }) {
  const set = (campo) => (valor) => onFieldChange(campo, valor)
  return (
    <Section title="Información general" headingLevel={3} compact={compact} defaultOpen={defaultOpen}>
      <FieldGrid cols={4}>
        <DateField label="Fecha" required={!readOnly} readOnly={readOnly} value={form.fecha} onChange={set('fecha')} />
        <TextField label="Nota" readOnly={readOnly} value={form.nota} onChange={set('nota')} />
        <SelectField
          label="Ubicación"
          required={!readOnly}
          readOnly={readOnly}
          placeholder="<Seleccionar>"
          options={ubicaciones}
          value={form.ubicacion}
          onChange={set('ubicacion')}
        />
        {/* El responsable nunca se edita: siempre como texto. */}
        <TextField label="Responsable despacho" readOnly value={responsable ?? ''} />
      </FieldGrid>
    </Section>
  )
}

/**
 * Transportes, dirección del cliente, valor declarado y flete por posición. Al crear vienen precargados desde la OV
 * (transportista inicial/final y dirección de envío elegida).
 * Fila 1 (3 columnas): Transporte inicial / Transporte final / Cliente, cada uno con su select y debajo una caja de
 * solo lectura con la dirección de lo elegido. Debajo de cada transporte, "Usar como depósito intermedio" (radio
 * excluyente entre los dos; un segundo clic lo desmarca).
 * Fila 2: valor declarado y flete por posición.
 * transportistas: opciones de transporte inicial/final ([{ value: id de ShipItem, label: displayName, descripcion }]);
 * la caja de cada transporte muestra la descripcion (dirección) del transportista elegido.
 * direcciones: libreta del cliente ([{ value, label, texto }]); si viene (al crear) el select "Cliente" copia el texto de
 * la dirección elegida en form.direccion (lo que se guarda). Sin direcciones (detalle) solo se muestra la caja.
 * form.depositoIntermedio ('inicial' | 'final' | ''): el back guarda la dirección de ese transportista en
 * custbody_deposito_traspaso del despacho.
 * valorDeclaradoSoloLectura: al crear el valor declarado viene de la OV y no se edita (vacío → "—" en gris).
 */
export function DatosTransporteSection({
  form,
  onFieldChange,
  transportistas = [],
  readOnly = false,
  valorDeclaradoSoloLectura = false,
  direcciones,
  compact = false,
  defaultOpen = true,
}) {
  const set = (campo) => (valor) => onFieldChange(campo, valor)
  const radioName = useId()
  const deposito = form.depositoIntermedio ?? ''
  const elegirDireccion = (id) => {
    onFieldChange('direccionId', id)
    const direccion = direcciones.find((d) => d.value === id)
    if (direccion) onFieldChange('direccion', direccion.texto ?? '')
  }

  // Caja gris de solo lectura (disabled toma el estilo de solo lectura de los campos).
  const cajaDireccion = (valor, etiqueta) => (
    <textarea rows={4} disabled aria-label={etiqueta} value={valor ?? ''} className={`${textareaClass()} w-full resize-none`} />
  )

  // Radio excluyente: onChange marca; onClick sobre el ya marcado lo desmarca (un radio nativo no se puede desmarcar).
  const radioDeposito = (opcion) => (
    <label className={`inline-flex items-center gap-1.5 text-xs text-ns-text ${readOnly ? '' : 'cursor-pointer'}`}>
      <input
        type="radio"
        name={radioName}
        checked={deposito === opcion}
        disabled={readOnly}
        onChange={() => onFieldChange('depositoIntermedio', opcion)}
        onClick={() => deposito === opcion && onFieldChange('depositoIntermedio', '')}
        className="accent-ns-blue"
      />
      Usar como depósito intermedio
    </label>
  )

  // Dirección del transportista elegido: la descripción de su opción (shipitem.description).
  const direccionTransportista = (id) => transportistas.find((t) => t.value === String(id ?? ''))?.descripcion

  const transporte = (label, nombre, opcion) => (
    <div className="flex flex-col gap-2">
      <SelectField
        label={label}
        readOnly={readOnly}
        placeholder="<Seleccionar>"
        options={transportistas}
        value={form[nombre]}
        onChange={set(nombre)}
      />
      {cajaDireccion(direccionTransportista(form[nombre]), `Dirección ${label.toLowerCase()}`)}
      {radioDeposito(opcion)}
    </div>
  )

  return (
    <Section title="Datos transporte" headingLevel={3} compact={compact} defaultOpen={defaultOpen}>
      <div className="flex flex-col gap-4">
        <FieldGrid cols={3}>
          {transporte('Transporte inicial', 'transporteInicial', 'inicial')}
          {transporte('Transporte final', 'transporteFinal', 'final')}
          <div className="flex flex-col gap-2">
            {direcciones ? (
              <>
                <SelectField
                  label="Cliente"
                  placeholder="<Seleccionar>"
                  options={direcciones}
                  value={form.direccionId}
                  onChange={elegirDireccion}
                />
                {cajaDireccion(form.direccion, 'Dirección cliente')}
              </>
            ) : (
              <Field label="Cliente">{cajaDireccion(form.direccion, 'Dirección cliente')}</Field>
            )}
          </div>
        </FieldGrid>
        <FieldGrid cols={2}>
          <TextField
            label="Valor declarado"
            type="number"
            min="0"
            step="0.01"
            readOnly={readOnly || valorDeclaradoSoloLectura}
            value={form.valorDeclarado}
            onChange={set('valorDeclarado')}
          />
          <TextField
            label="Flete por posición"
            type="number"
            min="0"
            step="0.01"
            readOnly={readOnly}
            value={form.fleteXPosicion}
            onChange={set('fleteXPosicion')}
          />
        </FieldGrid>
      </div>
    </Section>
  )
}
