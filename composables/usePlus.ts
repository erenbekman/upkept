import { Capacitor, registerPlugin, type PluginListenerHandle } from '@capacitor/core'

export interface PlusProduct { id: string; price: string; kind: 'annual' | 'lifetime'; trialDays: number }
export type PurchaseResult = 'purchased' | 'pending' | 'cancelled'

const UpkeptStore = registerPlugin<{
  products(): Promise<{ products: PlusProduct[] }>
  purchase(o: { id: string }): Promise<{ result: PurchaseResult; active: boolean }>
  restore(): Promise<{ active: boolean }>
  status(): Promise<{ active: boolean }>
  setIcon(o: { name: string | null }): Promise<void>
  share(o: { data: string; name: string }): Promise<void>
  addListener(event: 'plusChanged', fn: (e: { active: boolean }) => void): Promise<PluginListenerHandle>
}>('UpkeptStore')

export const PLUS_ICONS = [
  { id: 'light', name: 'AppIcon-Light' },
  { id: 'night', name: 'AppIcon-Night' },
  { id: 'mono', name: 'AppIcon-Mono' },
]

const ICON_KEY = 'app_icon'
let listening = false

export function usePlus() {
  const supported = Capacitor.getPlatform() === 'ios'
  const isPlus = useState('plus_active', () => false)
  const products = useState<PlusProduct[]>('plus_products', () => [])

  async function refresh() {
    if (!supported) return false
    const s = await UpkeptStore.status().catch(() => null)
    if (s) isPlus.value = s.active
    return !!s
  }

  async function setup() {
    if (!supported) return false
    if (!listening) {
      listening = true
      await UpkeptStore.addListener('plusChanged', (e) => { isPlus.value = e.active })
    }
    return refresh()
  }

  async function loadProducts() {
    if (!supported) return
    const r = await UpkeptStore.products().catch(() => null)
    if (r) products.value = r.products
  }

  async function purchase(id: string) {
    const r = await UpkeptStore.purchase({ id })
    if (r.active) isPlus.value = true
    return r.result
  }

  async function restore() {
    const r = await UpkeptStore.restore()
    isPlus.value = r.active
    return r.active
  }

  const icon = useState<string | null>('plus_icon', () => (import.meta.client ? localStorage.getItem(ICON_KEY) : null))

  async function setIcon(name: string | null) {
    await UpkeptStore.setIcon({ name })
    icon.value = name
    if (name) localStorage.setItem(ICON_KEY, name)
    else localStorage.removeItem(ICON_KEY)
  }

  const share = (data: string, name: string) => UpkeptStore.share({ data, name })

  return { supported, isPlus, products, refresh, setup, loadProducts, purchase, restore, icon, setIcon, share }
}
