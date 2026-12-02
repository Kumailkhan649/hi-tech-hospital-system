export default function DataTable({ columns, data, loading = false }) {
  return (
    <div className="bg-white rounded-4 border shadow-sm overflow-hidden">

      <div className="table-responsive">

        <table className="table table-hover align-middle mb-0">

          <thead className="table-light">
            <tr>
              {columns.map((col) => (
                <th
                  key={col.key}
                  className="text-brand-navy fw-semibold px-3 py-3"
                >
                  {col.label}
                </th>
              ))}
            </tr>
          </thead>


          <tbody>

            {loading && (
              <tr>
                <td
                  colSpan={columns.length}
                  className="text-center py-5 text-muted"
                >
                  Loading data...
                </td>
              </tr>
            )}


            {!loading && data.length === 0 && (
              <tr>
                <td
                  colSpan={columns.length}
                  className="text-center py-5 text-muted"
                >
                  No records found
                </td>
              </tr>
            )}


            {!loading && data.map((row, index) => (

              <tr key={row.id || index}>

                {columns.map((col) => (

                  <td key={col.key} className="px-3">

                    {
                      col.render
                        ? col.render(row)
                        : row[col.key] ?? '-'
                    }

                  </td>

                ))}

              </tr>

            ))}

          </tbody>

        </table>

      </div>

    </div>
  )
}