/// <reference types="node" />
// Fija la zona horaria ANTES de que arranquen los workers (heredan el entorno
// del proceso principal). La app se usa en Argentina (UTC-3): los bugs de
// fechas "off-by-one" solo aparecen con zona horaria negativa, y en CI la zona
// por defecto es UTC, donde pasarían desapercibidos.
export default function setup() {
  process.env.TZ = 'America/Argentina/Buenos_Aires'
}
