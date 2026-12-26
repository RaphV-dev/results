export type Sport = 'foot' | 'rugby' | 'volley' | 'f1' | 'esport'
export type Status = 'scheduled' | 'live' | 'finished' | 'postponed' | 'cancelled'
export interface Team { name: string; logo: string | null }
export interface RaceResult { pos: string; name: string; team: string; time: string }
export interface Stream { url: string; lang: string; official: boolean; main: boolean }
export interface Broadcaster { name: string; paid?: boolean; some?: boolean }
export interface Match {
  id: string; part: string; sport: Sport; comp: string; start: string; status: Status; timeTbd?: boolean
  home?: Team; away?: Team; score?: [number, number] | null; sets?: [number, number][]; note?: string | null
  game?: string; stage?: string; format?: string | null; streams?: Stream[]; tv?: Broadcaster[]
  title?: string; session?: string; place?: string; results?: RaceResult[]
}
export interface Source {
  id: string; label: string; status: 'ok' | 'missing-key' | 'error'
  updatedAt?: string | null; matches: Match[]; warnings: string[]
}
export interface Data { generatedAt: string; sources: Source[] }
