import { ref } from 'vue'

/**
 * Pedidos de escaneo desde el botón central de la barra de campo. La barra vive en el layout y el
 * marcaje decide qué hacer (cámara si hay, ingreso a mano si no), así que se comunican con un
 * contador: cada toque lo sube y el marcaje lo observa.
 */
export const pedidosEscaneo = ref(0)

export function pedirEscaneo() {
  pedidosEscaneo.value++
}
