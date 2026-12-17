/** 住宅出口戦略（売却）の設定 */

export type HousingExitTiming = 'start_of_year' | 'end_of_year'

export type HousingDispositionCostCategory =
  | 'brokerage'
  | 'demolition'
  | 'cleanup'
  | 'registration'
  | 'tax'
  | 'moving'
  | 'other'

export interface HousingDispositionCost {
  id: string
  category: HousingDispositionCostCategory
  label: string
  amount: number
}

export interface PostSaleHousingConfig {
  enabled: boolean
  /** 月額住居費（家賃・管理費・施設費等の合計） */
  monthlyCost: number
  /** 年間その他住居費 */
  annualOtherCost: number
  /** 入居時一時費用（敷金・礼金・保証料・家具・引越等） */
  initialCost: number
  /** 住居費のインフレ率。未指定ならシナリオ全体のインフレ率を使用 */
  inflationRate?: number
}

export interface HousingExitConfig {
  enabled: boolean
  saleAge: number
  timing: HousingExitTiming
  /** 売却時点の名目売却価格 */
  grossSalePrice: number
  costs: HousingDispositionCost[]
  postSaleHousing: PostSaleHousingConfig
}

export const DEFAULT_HOUSING_EXIT: HousingExitConfig = {
  enabled: false,
  saleAge: 70,
  timing: 'end_of_year',
  grossSalePrice: 0,
  costs: [],
  postSaleHousing: {
    enabled: false,
    monthlyCost: 0,
    annualOtherCost: 0,
    initialCost: 0,
  },
}
