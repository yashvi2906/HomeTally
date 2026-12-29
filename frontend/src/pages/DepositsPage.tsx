import type { Deposit } from '../api'
import { Icon } from '../components/Icon'
import { rupees } from '../format'
import { shortDate } from '../sentences'
import '../styles/pages.css'

type Props = { deposits: Deposit[]; onAdd: () => void }

export function DepositsPage({ deposits, onAdd }: Props) {
  return (
    <>
      <div className="page-head">
        <h1 className="page-title">Fixed deposits</h1>
        <button type="button" className="button button-main" onClick={onAdd}><Icon name="plus" size={18}/>Add deposit</button>
      </div>
      {deposits.length ? (
        <>
          <div className="table-frame">
            <table className="data-table" role="table">
              <thead role="rowgroup">
                <tr role="row">
                  <th role="columnheader" scope="col">Bank</th>
                  <th role="columnheader" scope="col" className="num">Principal</th>
                  <th role="columnheader" scope="col" className="num">Rate</th>
                  <th role="columnheader" scope="col">Matures</th>
                  <th role="columnheader" scope="col" className="num">Estimated maturity</th>
                </tr>
              </thead>
              <tbody role="rowgroup">
                {deposits.map(deposit => (
                  <tr role="row" key={deposit.id}>
                    <td role="cell" className="title">{deposit.bank}</td>
                    <td role="cell" className="num amount-cell">{rupees(deposit.principal)}</td>
                    {/* Number() drops the server's trailing zeros: 7.1000 reads 7.1. */}
                    <td role="cell" className="num">{Number(deposit.rate)}%</td>
                    <td role="cell" className="nowrap" data-label="Matures">{shortDate(deposit.maturity, true)}</td>
                    <td role="cell" className="num" data-label="Estimate at maturity">{rupees(deposit.estimated_maturity)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="page-note">Maturity amounts are estimates from the rate and dates entered. The bank's own figure may differ.</p>
        </>
      ) : (
        <div className="empty-state">
          <p>No fixed deposits yet. Use Add deposit, with the bank, amount, rate and dates from the deposit receipt.</p>
        </div>
      )}
    </>
  )
}
