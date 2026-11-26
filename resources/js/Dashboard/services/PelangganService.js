import { apiFetch } from '@/Dashboard/utils/apiClient'

export default class PelangganService {
    baseUrl = '/api/chart/pelanggan'
    crudUrl = '/api/v1/fact/pelanggan'
    filterUrl = '/api/v1/fact/pelanggan/filter'

    async getData(tahun = new Date().getFullYear(), tahunLalu = null) {
        try {
            const tl     = tahunLalu ?? tahun - 1
            const res    = await apiFetch(`${this.baseUrl}?tahun=${tahun}&tahun_lalu=${tl}`)
            const result = await res.json()
            return result.data
        } catch (error) {
            console.error('Gagal memuat data Pelanggan dari MySQL:', error)
            return null
        }
    }

    async muatData(tahun, tipe = 'realisasi') {
        const res = await apiFetch(`${this.crudUrl}/buat-tahun`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
            body: JSON.stringify({ tahun, tipe }),
        })
        if (!res.ok) throw new Error(`Gagal memuat data Pelanggan tahun ${tahun}`)
        return res.json()
    }

    async hapusData(tahun, tipe = 'semua') {
        const qs  = new URLSearchParams({ tahun, tipe }).toString()
        const res = await apiFetch(`${this.filterUrl}?${qs}`, {
            method: 'DELETE',
            headers: { Accept: 'application/json' },
        })
        if (!res.ok) throw new Error(`Gagal menghapus data Pelanggan tahun ${tahun}`)
        return res.json()
    }
}
