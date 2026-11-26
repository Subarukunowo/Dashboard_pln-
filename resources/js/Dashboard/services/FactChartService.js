import { apiFetch } from '@/Dashboard/utils/apiClient'

/** Service generic untuk endpoint /api/chart/* berbasis filter tahun. */
export default class FactChartService {
    constructor(baseUrl, { params = {}, transform = (result) => result?.data ?? null } = {}) {
        this.baseUrl   = baseUrl
        this.params    = params
        this.transform = transform
    }

    async getData(tahun = new Date().getFullYear(), extra = {}) {
        try {
            const resolved = typeof this.params === 'function' ? this.params(tahun) : this.params
            const query    = new URLSearchParams({ tahun, ...resolved, ...extra })
            const res      = await apiFetch(`${this.baseUrl}?${query}`)
            const result   = await res.json()
            return this.transform(result)
        } catch (error) {
            console.error(`Gagal load data ${this.baseUrl}:`, error)
            return null
        }
    }
}
