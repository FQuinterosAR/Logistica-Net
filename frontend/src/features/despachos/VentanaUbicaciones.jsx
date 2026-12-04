import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'

/**
 * Dibuja `children` en otra ventana, ya abierta con window.open en el click (abrirla en un efecto puede hacer que el
 * navegador la bloquee). Copia los estilos de la app, así la tabla se ve igual y se actualiza con el modal.
 * Si el usuario la cierra avisa con onCerrar; al desmontar (se cierra o se genera el despacho) la cierra.
 */
export default function VentanaUbicaciones({ ventana, titulo, onCerrar, children }) {
  const [contenedor, setContenedor] = useState(null)

  // onCerrar solo llama al setter del modal: alcanza con el de la primera vez.
  useEffect(() => {
    const doc = ventana.document
    doc.head.innerHTML = ''
    doc.body.innerHTML = ''
    // El build trae el CSS en un <style> del head: se copia tal cual.
    document.querySelectorAll('style, link[rel="stylesheet"]').forEach((n) => doc.head.appendChild(n.cloneNode(true)))
    doc.body.className = 'm-0 bg-white p-4 font-ns text-[13px] text-ns-text'

    const div = doc.createElement('div')
    doc.body.appendChild(div)
    setContenedor(div)

    const alCerrar = () => onCerrar?.()
    ventana.addEventListener('pagehide', alCerrar)
    return () => {
      ventana.removeEventListener('pagehide', alCerrar)
      ventana.close()
    }
  }, [ventana])

  useEffect(() => {
    ventana.document.title = titulo
  }, [ventana, titulo])

  return contenedor ? createPortal(children, contenedor) : null
}
