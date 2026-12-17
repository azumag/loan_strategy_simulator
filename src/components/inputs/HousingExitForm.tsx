import { useScenario } from '../../store/scenario-store'
import { SliderInput } from '../ui/SliderInput'
import { HousingDispositionCost, HousingDispositionCostCategory } from '../../types/housing-exit'

const COST_CATEGORY_LABELS: Record<HousingDispositionCostCategory, string> = {
  brokerage: '仲介手数料',
  demolition: '解体費',
  cleanup: '残置物処分・測量・整地費',
  registration: '登記・抵当権抹消費用',
  tax: '譲渡所得税等の見積額',
  moving: '引越費用',
  other: 'その他',
}

export function HousingExitForm() {
  const { scenario, dispatch } = useScenario()
  const exit = scenario.housingExit
  const postSale = exit.postSaleHousing

  const update = (payload: Partial<typeof exit>) =>
    dispatch({ type: 'UPDATE_HOUSING_EXIT', payload: payload as never })

  const updatePostSale = (payload: Partial<typeof postSale>) =>
    update({ postSaleHousing: { ...postSale, ...payload } })

  const addCost = () => {
    const newCost: HousingDispositionCost = {
      id: `cost-${Date.now()}`,
      category: 'other',
      label: '',
      amount: 0,
    }
    update({ costs: [...exit.costs, newCost] })
  }

  const updateCost = (id: string, patch: Partial<HousingDispositionCost>) =>
    update({ costs: exit.costs.map((c) => (c.id === id ? { ...c, ...patch } : c)) })

  const removeCost = (id: string) =>
    update({ costs: exit.costs.filter((c) => c.id !== id) })

  const totalCosts = exit.costs.reduce((sum, c) => sum + c.amount, 0)
  // 売却年齢以降に設定された繰上返済の警告
  const postSalePrepayments = scenario.strategy.prepayments.filter(
    (p) => p.mode === 'annual' || (p.mode === 'one_time' && (p.age ?? 0) >= exit.saleAge),
  )

  return (
    <div className="space-y-6">
      <h2 className="text-lg font-semibold text-gray-800">住宅出口戦略</h2>

      <label className="flex items-center gap-2">
        <input
          type="checkbox"
          checked={exit.enabled}
          onChange={(e) => update({ enabled: e.target.checked })}
        />
        <span className="text-sm font-medium text-gray-700">出口戦略（住宅売却）を使用する</span>
      </label>

      {exit.enabled && (
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <SliderInput
              label="売却年齢"
              value={exit.saleAge}
              onChange={(v) => update({ saleAge: Math.round(v) })}
              min={scenario.scenario.startAge}
              max={scenario.scenario.endAge}
              step={1}
              unit="歳"
            />
            <SliderInput
              label="売却価格（売却時点の名目額）"
              value={exit.grossSalePrice / 10000}
              onChange={(v) => update({ grossSalePrice: Math.round(v * 10000) })}
              min={0}
              max={10000}
              step={100}
              unit="万円"
            />
          </div>

          <div className="space-y-1">
            <span className="text-sm font-medium text-gray-700">売却タイミング</span>
            <div className="flex gap-4">
              <label className="flex items-center gap-1">
                <input
                  type="radio"
                  name="exit-timing"
                  checked={exit.timing === 'start_of_year'}
                  onChange={() => update({ timing: 'start_of_year' })}
                />
                <span className="text-sm">年初（当年の返済・維持費なし）</span>
              </label>
              <label className="flex items-center gap-1">
                <input
                  type="radio"
                  name="exit-timing"
                  checked={exit.timing === 'end_of_year'}
                  onChange={() => update({ timing: 'end_of_year' })}
                />
                <span className="text-sm">年末（当年の返済・維持費あり）</span>
              </label>
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-gray-700">売却・処分関連費用</h3>
              <button
                type="button"
                className="text-sm text-blue-600 hover:underline"
                onClick={addCost}
              >
                + 費用を追加
              </button>
            </div>
            {exit.costs.length === 0 && (
              <p className="text-xs text-gray-500">費用が未登録です。仲介手数料・解体費などを追加してください。</p>
            )}
            {exit.costs.map((cost) => (
              <div key={cost.id} className="flex items-center gap-2">
                <select
                  className="border rounded px-2 py-1 text-sm"
                  value={cost.category}
                  onChange={(e) => updateCost(cost.id, { category: e.target.value as HousingDispositionCostCategory })}
                >
                  {Object.entries(COST_CATEGORY_LABELS).map(([value, label]) => (
                    <option key={value} value={value}>{label}</option>
                  ))}
                </select>
                <input
                  type="text"
                  className="border rounded px-2 py-1 text-sm flex-1"
                  placeholder="ラベル（任意）"
                  value={cost.label}
                  onChange={(e) => updateCost(cost.id, { label: e.target.value })}
                />
                <input
                  type="number"
                  className="border rounded px-2 py-1 text-sm w-28 text-right"
                  min={0}
                  step={10}
                  value={cost.amount / 10000}
                  onChange={(e) => {
                    const v = parseFloat(e.target.value)
                    if (Number.isFinite(v)) updateCost(cost.id, { amount: Math.max(0, Math.round(v * 10000)) })
                  }}
                />
                <span className="text-xs text-gray-500">万円</span>
                <button
                  type="button"
                  className="text-xs text-red-600 hover:underline"
                  onClick={() => removeCost(cost.id)}
                >
                  削除
                </button>
              </div>
            ))}
            {exit.costs.length > 0 && (
              <p className="text-xs text-gray-600">費用合計: {Math.round(totalCosts / 10000).toLocaleString()}万円</p>
            )}
            <p className="text-xs text-gray-500">
              譲渡所得税は取得費・減価償却・特例で複雑になるため自動計算しません。見積額を手入力してください。
            </p>
          </div>

          <div className="space-y-2 border-t pt-4">
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={postSale.enabled}
                onChange={(e) => updatePostSale({ enabled: e.target.checked })}
              />
              <span className="text-sm font-medium text-gray-700">売却後の住居費を設定する</span>
            </label>

            {postSale.enabled && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <SliderInput
                  label="月額住居費（家賃・管理費等）"
                  value={postSale.monthlyCost / 10000}
                  onChange={(v) => updatePostSale({ monthlyCost: Math.round(v * 10000) })}
                  min={0}
                  max={50}
                  step={0.5}
                  unit="万円"
                />
                <SliderInput
                  label="年間その他住居費"
                  value={postSale.annualOtherCost / 10000}
                  onChange={(v) => updatePostSale({ annualOtherCost: Math.round(v * 10000) })}
                  min={0}
                  max={100}
                  step={1}
                  unit="万円"
                />
                <SliderInput
                  label="入居時一時費用（敷金・礼金・引越等）"
                  value={postSale.initialCost / 10000}
                  onChange={(v) => updatePostSale({ initialCost: Math.round(v * 10000) })}
                  min={0}
                  max={500}
                  step={10}
                  unit="万円"
                />
                <SliderInput
                  label="住居費インフレ率（0ならシナリオ全体の率）"
                  value={(postSale.inflationRate ?? 0) * 100}
                  onChange={(v) => updatePostSale({ inflationRate: v / 100 })}
                  min={0}
                  max={5}
                  step={0.1}
                  unit="%"
                />
              </div>
            )}
          </div>

          {postSalePrepayments.length > 0 && (
            <p className="text-xs text-amber-600">
              警告: 売却年齢（{exit.saleAge}歳）以降に設定された繰上返済があります。売却後の繰上返済は実行されません。
            </p>
          )}
        </>
      )}
    </div>
  )
}
