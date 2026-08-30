import type { Connect, Plugin, PreviewServer, ViteDevServer } from 'vite'
import { buildLanOrigin, pickLanIpv4 } from './lanAddress.ts'

function attachLanJson(
  middlewares: Connect.Server,
  getHttps: () => boolean,
  getPort: () => number,
) {
  middlewares.use('/__phonorama/lan.json', (_req, res) => {
    const https = getHttps()
    const port = getPort()
    const ip = pickLanIpv4()
    const origin = buildLanOrigin({ https, port, ip })
    res.setHeader('Content-Type', 'application/json; charset=utf-8')
    res.setHeader('Cache-Control', 'no-store')
    res.end(JSON.stringify({ ip, origin, https, port }))
  })
}

/** Serves LAN share origin so QR codes never point phones at localhost. */
export function phonoramaLanPlugin(): Plugin {
  return {
    name: 'phonorama-lan',
    configureServer(server: ViteDevServer) {
      attachLanJson(
        server.middlewares,
        () => Boolean(server.config.server.https),
        () => server.config.server.port ?? 43127,
      )
    },
    configurePreviewServer(server: PreviewServer) {
      attachLanJson(
        server.middlewares,
        () => Boolean(server.config.preview.https),
        () => server.config.preview.port ?? 43127,
      )
    },
  }
}
