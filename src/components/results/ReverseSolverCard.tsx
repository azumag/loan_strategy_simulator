import { useState } from 'react'
import { Calculator, AlertTriangle, TrendingUp, ShoppingBasket } from 'lucide-react'
import { useScenario } from '../../store/scenario-store'
import { solveMaxMonthlyLivingCost, solveMaxAnnualInvestment } from '../../core/solver'

const fmtMan = (n: number) => `${Math.round(n / 10000).toLocaleString()}万円`

/**
 * 逆算シミュレーター (#47)
 *
 * 「生活費はどれだけ取れるか」「積立はどれだけできるか」を、
 * 最低現金バッファを割らない制約の下で二分探索により求める。
 * 計算はボタン押下時のみ実行する（シナリオ変更のたびに数十回の
 * シミュレーションが走るのを避けるため）。
 */
export function ReverseSolverCard() {
  const { scenario } = useScenario()
  const [computing, setComputing] = useState(false)
  const [result, setResult] = useState<{
    living: ReturnType<typeof solveMaxMonthlyLivingCost>
    invest: ReturnType<typeof solveMaxAnnualInvestment>
  } | null>(null)

  const buffer = scenario.scenario.minimumCashBuffer ?? 0
  const currentMonthly = scenario.living.monthlyBaseCost
  const isUnified = (scenario.assets.investmentContributionMode ?? 'separate') === 'unified'
  const currentAnnualInvest = isUnified
    ? (scenario.assets.totalAnnualInvestment ?? 0)
    : (scenario.assets.annualNisaContribution ?? 0) + (scenario.assets.annualSavingsContribution ?? 0)

  const compute = () => {
    setComputing(true)
    // 描画を一度挟んでから重い計算を走らせる
    setTimeout(() => {
      const living = solveMaxMonthlyLivingCost(scenario)
      const invest = solveMaxAnnualInvestment(scenario)
      setResult({ living, invest })
      setComputing(false)
    }, 10)
  }

  return (
    <section className="card p-5 flex flex-col gap-4">
      <div className="flex items-center gap-2">
        <Calculator size={18} />
        <h2 className="text-lg font-bold">逆算シミュレーター</h2>
      </div>
      <p className="text-sm t-fg3">
        現在の収入・ローン・支出条件のもとで、最低現金バッファ（{fmtMan(buffer)}）を
        一生涯割らない範囲で増やせる上限を推定します。
      </p>
      <div>
        <button className="btn btn-primary" onClick={compute} disabled={computing}>
          {computing ? '計算中…' : '上限を計算する'}
        </button>
      </div>

      {result && (
        <div className="grid md:grid-cols-2 gap-4">
          <div className="rounded-2xl p-4" style={{ background: 'var(--bg-inset)' }}>
            <div className="flex items-center gap-2 mb-2">
              <ShoppingBasket size={14} />
              <span className="text-sm font-bold">月間基礎生活費の上限</span>
            </div>
            {result.living.maxMonthlyBaseCost === null ? (
              <div className="flex items-start gap-2 text-sm" style={{ color: 'var(--danger, #c00)' }}>
                <AlertTriangle size={14} className="mt-0.5 shrink-0" />
                <span>生活費を0にしてもバッファを割ります。収入・ローン・固定費の見直しが必要です。</span>
              </div>
            ) : (
              <>
                <div className="text-xl font-bold">約{Math.round(result.living.maxMonthlyBaseCost / 10000).toLocaleString()}万円/月</div>
                <div className="text-xs t-fg3 mt-1">
                  現在の設定: {Math.round(currentMonthly / 10000).toLocaleString()}万円/月
                  {result.living.maxMonthlyBaseCost >= 3_000_000 && '（探索上限に到達: 実質的な制約なし）'}
                </div>
              </>
            )}
          </div>

          <div className="rounded-2xl p-4" style={{ background: 'var(--bg-inset)' }}>
            <div className="flex items-center gap-2 mb-2">
              <TrendingUp size={14} />
              <span className="text-sm font-bold">年間積立額の上限</span>
            </div>
            {result.invest.maxAnnualInvestment === null ? (
              <div className="flex items-start gap-2 text-sm" style={{ color: 'var(--danger, #c00)' }}>
                <AlertTriangle size={14} className="mt-0.5 shrink-0" />
                <span>積立ゼロでもバッファを割ります。まず収支の健全化が必要です。</span>
              </div>
            ) : (
              <>
                <div className="text-xl font-bold">約{fmtMan(result.invest.maxAnnualInvestment)}/年</div>
                <div className="text-xs t-fg3 mt-1">
                  現在の設定: {fmtMan(currentAnnualInvest)}/年（NISA優先配分を仮定）
                  {result.invest.maxAnnualInvestment >= 20_000_000 && '（探索上限に到達: 実質的な制約なし）'}
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {result && (
        <p className="text-xs t-fg3">
          ※ 二分探索による近似値です。生活費は基礎生活費のみを変動させ、光熱費・教育費などは現在値で固定しています。
          積立はNISA年360万円を優先し残りを課税口座に回す配分を仮定しています。税制・運用成績は試算の仮定に依存し、将来を保証するものではありません。
        </p>
      )}
    </section>
  )
}
