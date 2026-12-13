import { API_URL } from './api';
import { useState, useEffect } from 'react';
import axios from 'axios';

function BloodInventory() {
  const [inventory, setInventory] = useState([]);
  const [selectedMonth, setSelectedMonth] = useState(() => new Date().toISOString().slice(0, 7));
  const [report, setReport] = useState(null);

  const loadInventory = async () => {
    try {
      const res = await axios.get(`${API_URL}/api/inventory/summary`);
      setInventory(res.data);
    } catch (err) {
      console.error(err);
    }
  };

  const loadMonthlyReport = async (monthVal) => {
    try {
      const res = await axios.get(`${API_URL}/api/reports/monthly?month=` + monthVal);
      setReport(res.data);
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    loadInventory();
    loadMonthlyReport(selectedMonth);
  }, [selectedMonth]);

  const downloadCsvReport = () => {
    if (!report) return;
    const rows = [
      ['BloodConnect Monthly Report', report.month],
      [],
      ['Metric', 'Count'],
      ['Total Pre-Screened Donors', report.summary.totalScreenedDonors],
      ['Successful Blood Donations', report.summary.successfulDonations],
      ['Total Blood Volume Collected (mL)', report.summary.totalVolumeMl],
      ['Deferred at Camp', report.summary.deferredAtCamp],
      ['Verified Patient Requests', report.summary.verifiedPatientRequests],
      ['Rejected Fake Requests', report.summary.rejectedFakeRequests],
      [],
      ['Blood Group', 'Units Collected', 'Verified Patient Requests'],
      ...report.groupBreakdown.map((g) => [g.bloodGroup, g.donationsCount, g.requestsCount])
    ];

    const csvContent = 'data:text/csv;charset=utf-8,' + rows.map((r) => r.join(',')).join('\n');
    const link = document.createElement('a');
    link.setAttribute('href', encodeURI(csvContent));
    link.setAttribute('download', 'BloodConnect_Report_' + report.month + '.csv');
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div>
      {/* 1. LIVE STOCK INVENTORY */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
        <div className="section-title" style={{ margin: 0, border: 'none' }}>
          1. Live Blood Bank Stock Inventory (Units)
        </div>
        <button
          type="button"
          onClick={() => { loadInventory(); loadMonthlyReport(selectedMonth); }}
          style={{ width: 'auto', marginTop: 0, padding: '6px 14px', fontSize: '13px', background: '#1e293b' }}
        >
          Refresh Data
        </button>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '12px', marginBottom: '32px' }}>
        {inventory.map((item) => (
          <div
            key={item.bloodGroup}
            style={{
              background: item.availableUnits > 0 ? '#f0fdf4' : '#fef2f2',
              border: '1.5px solid ' + (item.availableUnits > 0 ? '#86efac' : '#fecaca'),
              borderRadius: '10px',
              padding: '14px',
              textAlign: 'center'
            }}
          >
            <div style={{ fontSize: '20px', fontWeight: 800, color: '#b91c1c' }}>{item.bloodGroup}</div>
            <div style={{ fontSize: '24px', fontWeight: 700, color: '#0f172a', margin: '4px 0' }}>
              {item.availableUnits} <span style={{ fontSize: '12px', fontWeight: 500 }}>Units</span>
            </div>
            <small style={{ color: '#475569', fontSize: '11.5px' }}>
              Collected: {item.collectedUnits} | Reserved: {item.reservedUnits}
            </small>
          </div>
        ))}
      </div>

      {/* 2. MONTHLY REPORT SECTION */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px', marginBottom: '16px', paddingTop: '16px', borderTop: '2px solid #e2e8f0' }}>
        <div className="section-title" style={{ margin: 0, border: 'none' }}>
          2. Monthly Camp & Blood Bank Report
        </div>

        <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
          <input
            type="month"
            value={selectedMonth}
            onChange={(e) => setSelectedMonth(e.target.value)}
            style={{ padding: '6px 10px', borderRadius: '6px', border: '1.5px solid #cbd5e1', fontSize: '13.5px' }}
          />
          <button
            type="button"
            onClick={downloadCsvReport}
            style={{ width: 'auto', marginTop: 0, padding: '7px 14px', fontSize: '13px', background: '#16a34a' }}
          >
            Download CSV
          </button>
        </div>
      </div>

      {report && (
        <>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '12px', marginBottom: '20px' }}>
            <div style={{ background: '#f8fafc', border: '1px solid #cbd5e1', borderRadius: '8px', padding: '12px', textAlign: 'center' }}>
              <div style={{ fontSize: '22px', fontWeight: 800, color: '#15803d' }}>{report.summary.successfulDonations}</div>
              <small style={{ color: '#475569', fontWeight: 600 }}>Units Collected ({report.summary.totalVolumeMl} mL)</small>
            </div>

            <div style={{ background: '#f8fafc', border: '1px solid #cbd5e1', borderRadius: '8px', padding: '12px', textAlign: 'center' }}>
              <div style={{ fontSize: '22px', fontWeight: 800, color: '#0284c7' }}>{report.summary.verifiedPatientRequests}</div>
              <small style={{ color: '#475569', fontWeight: 600 }}>Verified Patient Requests</small>
            </div>

            <div style={{ background: '#f8fafc', border: '1px solid #cbd5e1', borderRadius: '8px', padding: '12px', textAlign: 'center' }}>
              <div style={{ fontSize: '22px', fontWeight: 800, color: '#dc2626' }}>
                {report.summary.deferredAtCamp} / {report.summary.rejectedFakeRequests}
              </div>
              <small style={{ color: '#475569', fontWeight: 600 }}>Camp Deferrals / Fake Slips Blocked</small>
            </div>
          </div>

          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13.5px', textAlign: 'left' }}>
            <thead>
              <tr style={{ background: '#f1f5f9', borderBottom: '2px solid #cbd5e1' }}>
                <th style={{ padding: '10px' }}>Blood Group</th>
                <th style={{ padding: '10px' }}>Units Donated</th>
                <th style={{ padding: '10px' }}>Verified Patient Requests</th>
              </tr>
            </thead>
            <tbody>
              {report.groupBreakdown.map((row) => (
                <tr key={row.bloodGroup} style={{ borderBottom: '1px solid #e2e8f0' }}>
                  <td style={{ padding: '8px 10px', fontWeight: 700, color: '#b91c1c' }}>{row.bloodGroup}</td>
                  <td style={{ padding: '8px 10px' }}>{row.donationsCount}</td>
                  <td style={{ padding: '8px 10px' }}>{row.requestsCount}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}
    </div>
  );
}

export default BloodInventory;

