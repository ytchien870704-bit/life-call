export interface RemotePeriod { start: string; end: string } // 含頭含尾，YYYY-MM-DD

export interface Settings {
  personId: 'mom'
  personName: string // 預設 '媽媽'
  birthYear: number
  meetingsPerYear: number
  endAge: number
  remotePeriods: RemotePeriod[]
  lastBackupAt?: string
}

export interface StoredPhoto { type: string; data: ArrayBuffer }

export interface Entry {
  id: string
  personId: 'mom'
  date: string
  text?: string
  photo?: StoredPhoto
  createdAt: string // ISO 時間
}
