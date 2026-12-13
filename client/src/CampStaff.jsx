import { API_URL } from './api';
import { useState, useEffect } from 'react';
import axios from 'axios';
import { Html5QrcodeScanner } from 'html5-qrcode';

function CampStaff({ staffUser }) {
  const [donorIdInput, setDonorIdInput] = useState('');
  const [donor, setDonor] = useState(null);
  const [scannerOpen, setScannerOpen] = useState(false);

  const [vitals, setVitals] = useState({
    hemoglobin: '',
    bpSystolic: '',
    bpDiastolic: '',
    pulse: '',
    temperature: '36.8',
    doctorName: staffUser?.name || 'Dr. Meenakshi',
    doctorApproved: false,
    bagBarcode: ''
  });

  const [screeningResult, setScreeningResult] = useState(null);
  const [donationsList, setDonationsList] = useState([]);

  const fetchDonations = async () => {
    try {
      const res = await axios.get(`${API_URL}/api/donations`);
      setDonationsList(res.data);
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    fetchDonations();
  }, []);

  useEffect(() => {
    if (!scannerOpen) return;
    const scanner = new Html5QrcodeScanner('qr-reader', { fps: 10, qrbox: 220 }, false);
    scanner.render(
      (decodedText) => {
        try {
          const parsed = JSON.parse(decodedText);
          if (parsed.donorId) {
            setDonorIdInput(parsed.donorId);
            lookupDonor(parsed.donorId);
            setScannerOpen(false);
            scanner.clear();
          }
        } catch {
          setDonorIdInput(decodedText);
          lookupDonor(decodedText);
          setScannerOpen(false);
          scanner.clear();
        }
      },
      () => {}
    );
    return () => scanner.clear().catch(() => {});
  }, [scannerOpen]);

  const lookupDonor = async (idToFetch) => {
    const targetId = idToFetch || donorIdInput.trim();
    if (!targetId) return;
    setScreeningResult(null);
    try {
      const res = await axios.get(`${API_URL}/api/donors/` + targetId);
      setDonor(res.data);
    } catch (err) {
      setDonor(null);
      alert(err.response?.data?.error || 'Donor not found.');
    }
  };

  const handleVitalChange = (e) => {
    const { name, value, type, checked } = e.target;
    setVitals({ ...vitals, [name]: type === 'checkbox' ? checked : value });
  };

  const handleCompleteScreening = async (e) => {
    e.preventDefault();
    try {
      const res = await axios.post(`${API_URL}/api/camps/complete-screening`, {
        donorId: donor.donorId,
        ...vitals
      });
      setScreeningResult(res.data);
      if (res.data.status === 'DONATION_COMPLETED') {
        fetchDonations();
      }
    } catch (err) {
      alert(err.response?.data?.error || 'Error saving screening record.');
    }
  };

  return (
    <div>
      <div className="section-title">Medical Officer Desk — Scan Donor QR & Record Clinical Vitals</div>

      <div className="grid-2" style={{ alignItems: 'end', marginBottom: '12px' }}>
        <div className="form-group" style={{ marginBottom: 0 }}>
          <label>Donor ID (from QR Pass)</label>
          <input
            type="text"
            value={donorIdInput}
            onChange={(e) => setDonorIdInput(e.target.value)}
            placeholder="Paste Donor UUID or Scan QR"
          />
        </div>
        <div style={{ display: 'flex', gap: '8px' }}>
          <button
            type="button"
            className="submit-btn"
            style={{ marginTop: 0, background: '#1e293b' }}
            onClick={() => lookupDonor()}
          >
            Fetch Donor
          </button>
          <button
            type="button"
            className="submit-btn"
            style={{ marginTop: 0, background: '#0284c7' }}
            onClick={() => setScannerOpen(!scannerOpen)}
          >
            {scannerOpen ? 'Close Camera' : 'Scan QR'}
          </button>
        </div>
      </div>

      {scannerOpen && (
        <div style={{ margin: '16px 0', border: '1px solid #cbd5e1', borderRadius: '8px', padding: '10px' }}>
          <div id="qr-reader" style={{ width: '100%' }}></div>
        </div>
      )}

      {donor && (
        <div style={{ background: '#f8fafc', border: '1.5px solid #cbd5e1', borderRadius: '10px', padding: '16px', marginTop: '16px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
            <div>
              <h3 style={{ margin: 0, color: '#0f172a' }}>{donor.fullName} ({donor.bloodGroup})</h3>
              <small style={{ color: '#475569' }}>
                Age: {donor.age} | Weight: {donor.weightKg} kg | Gender: {donor.gender}
              </small>
            </div>
            <span className="bag-pill">Bag Size: {donor.recommendedBag}</span>
          </div>

          <form onSubmit={handleCompleteScreening}>
            <div className="section-title">On-Site Vitals & Blood Bag Assignment</div>

            <div className="grid-2">
              <div className="form-group">
                <label>Hemoglobin (g/dL) — Min 12.5</label>
                <input type="number" step="0.1" name="hemoglobin" required value={vitals.hemoglobin} onChange={handleVitalChange} placeholder="e.g. 13.4" />
              </div>

              <div className="form-group">
                <label>Pulse (bpm) — 60 to 100</label>
                <input type="number" name="pulse" required value={vitals.pulse} onChange={handleVitalChange} placeholder="e.g. 76" />
              </div>
            </div>

            <div className="grid-2">
              <div className="form-group">
                <label>BP Systolic (100–140 mmHg)</label>
                <input type="number" name="bpSystolic" required value={vitals.bpSystolic} onChange={handleVitalChange} placeholder="e.g. 120" />
              </div>

              <div className="form-group">
                <label>BP Diastolic (60–90 mmHg)</label>
                <input type="number" name="bpDiastolic" required value={vitals.bpDiastolic} onChange={handleVitalChange} placeholder="e.g. 80" />
              </div>
            </div>

            <div className="grid-2">
              <div className="form-group">
                <label>Body Temperature (°C)</label>
                <input type="number" step="0.1" name="temperature" required value={vitals.temperature} onChange={handleVitalChange} />
              </div>

              <div className="form-group">
                <label>Medical Officer Name</label>
                <input type="text" name="doctorName" required value={vitals.doctorName} onChange={handleVitalChange} />
              </div>
            </div>

            <div className="form-group">
              <label>Blood Bag Barcode ID</label>
              <input type="text" name="bagBarcode" required value={vitals.bagBarcode} onChange={handleVitalChange} placeholder="e.g. BAG-MDU-2026-001" />
            </div>

            <div className="checkbox-card">
              <input type="checkbox" id="doctorApproved" name="doctorApproved" checked={vitals.doctorApproved} onChange={handleVitalChange} />
              <label htmlFor="doctorApproved">
                Medical Officer Clearance: Donor vitals verified and fit for {donor.recommendedBag} blood collection.
              </label>
            </div>

            <button type="submit" className="submit-btn">
              Approve & Link Blood Bag ({donor.recommendedBag})
            </button>
          </form>
        </div>
      )}

      {screeningResult && screeningResult.status === 'DONATION_COMPLETED' && (
        <div className="result-card eligible">
          <h2>Donation Approved & Blood Bag Linked!</h2>
          <p><strong>Bag Barcode:</strong> {screeningResult.donationRecord.bagBarcode} ({screeningResult.donationRecord.volume})</p>
          <p style={{ fontSize: '14px', color: '#166534' }}>
            Donor account locked for recovery. <strong>Next Eligible Date:</strong> {screeningResult.donationRecord.nextEligibleDate}
          </p>
        </div>
      )}

      {screeningResult && screeningResult.status === 'DEFERRED_AT_CAMP' && (
        <div className="result-card ineligible">
          <h2>Deferred at Camp Screening</h2>
          <ul>
            {screeningResult.reasons.map((r, i) => <li key={i}>{r}</li>)}
          </ul>
        </div>
      )}

      {donationsList.length > 0 && (
        <div style={{ marginTop: '28px' }}>
          <div className="section-title">Collected Blood Bags Log ({donationsList.length})</div>
          {donationsList.map((item) => (
            <div
              key={item.donationId}
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                padding: '10px 14px',
                background: '#f8fafc',
                border: '1px solid #e2e8f0',
                borderRadius: '8px',
                marginBottom: '8px',
                fontSize: '13.5px'
              }}
            >
              <span><strong>{item.bagBarcode}</strong> — {item.donorName} ({item.bloodGroup})</span>
              <span style={{ color: '#15803d', fontWeight: 600 }}>{item.volume} | Hb: {item.vitals.hemoglobin}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default CampStaff;

