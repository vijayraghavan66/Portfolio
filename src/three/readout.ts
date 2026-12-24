import { CanvasTexture, MeshBasicMaterial, SRGBColorSpace } from 'three'
import { type } from './textures'

/** The small display on the front panel. It shows the same status line the page is showing. */
export class Readout {
  material: MeshBasicMaterial; private x: CanvasRenderingContext2D; private map: CanvasTexture; private last = ''
  constructor() {
    const c = document.createElement('canvas'); c.width = 768; c.height = 512; this.x = c.getContext('2d')!
    this.map = new CanvasTexture(c); this.map.colorSpace = SRGBColorSpace; this.map.anisotropy = 16
    this.material = new MeshBasicMaterial({ map: this.map, color: '#000' }); this.set('GET / 200 OK')
  }
  set(line: string) {
    if (line === this.last) return; this.last = line
    const x = this.x, code = line.match(/\b\d{3}\b/)?.[0] ?? '200', [ask, word] = line.includes(code) ? line.split(code).map((s) => s.trim()) : [line, 'OK']
    x.fillStyle = '#050506'; x.fillRect(0, 0, 768, 512); x.fillStyle = '#f3e4d2'
    type(x, 74, 480); x.fillText(ask || 'VR-26', 52, 116, 660); x.fillRect(52, 150, 664, 4)
    type(x, 250, 520); x.fillText(code, 40, 372); type(x, 74, 480); x.fillStyle = '#b9aa98'; x.fillText(word || 'OK', 52, 462, 660)
    this.map.needsUpdate = true
  }
  update(power: number) { this.material.color.setScalar(power * 0.85) }
}
