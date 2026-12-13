import { API_URL } from './api';
import { useState, useEffect } from 'react';
import axios from 'axios';

function PatientPortal({ staffUser }) {
  const [patientForm, setPatientForm] = useState({
    patientName: '',
    attenderPhone: '',
    patientBloodGroup: 'O+',
    componentType: 'WHOLE_BLOOD',
    unitsNeeded: 1,
    hospitalName: '',
    wardOrBed: '',
    urgency: 'NORMAL'
  });
  const [slipFile, setSlipFile] = useState(null);
  const [requests, setRequests] = useState([]);
  const [matchedResult, setMatchedResult] = useState(null);

  const fetchRequests = async () => {
    try {
      const res = await axios.get(`${API_URL}/api/patients/requests`);
      setRequests(res.data);
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    fetchRequests();
  }, []);

  const handleChange = (e) => {
    setPatientForm({ ...patientForm, [e.target.name]: e.target.value });
  };

  const handleRequestSubmit = async (e) => {
    e.preventDefault();
    if (!slipFile) {
      alert('Please upload the Hospital Blood Requisition Slip.');
      return;
    }

    const data = new FormData();
    Object.keys(patientForm).forEach((key) => data.append(key, patientForm[key]));
    data.append('requisitionSlip', slipFile);

    try {
      const res = await axios.post(`${API_URL}/api/patients/request`, data);
      alert(res.data.message);
      fetchRequests();
    } catch (err) {
      alert(err.response?.data?.error || 'Error submitting patient blood request.');
    }
  };

  const handleVerifyAction = async (requestId, action) => {
    try {
      const res = await axios.patch(`${API_URL}/api/patients/verify/` + requestId, {
        action,
        verifiedByStaff: staffUser?.name || 'Medical Officer'
      });
      alert(res.data.message);
      if (res.data.matchedDonors) {
        setMatchedResult({
          request: res.data.request,
          donors: res.data.matchedDonors
        });
      }
      fetchRequests();
    } catch (err) {
      alert(err.response?.data?.error || 'Error updating verification status.');
    }
  };

  const isDoctor = staffUser?.role === 'MEDICAL_OFFICER';

  return (
    <div>
      <form onSubmit={handleRequestSubmit}>
        <div className="section-title">1. Patient Blood Request (Requires Hospital Requisition Slip)</div>

        <div className="grid-2">
          <div className="form-group">
            <label>Patient Full Name</label>
            <input type="text" name="patientName" required onChange={handleChange} placeholder="e.g. Karthik Raja" />
          </div>

          <div className="form-group">
            <label>Attender Mobile Number</label>
            <input type="tel" name="attenderPhone" required onChange={handleChange} placeholder="10-digit mobile" />
          </div>
        </div>

        <div className="grid-2">
          <div className="form-group">
            <label>Required Blood Group</label>
            <select name="patientBloodGroup" value={patientForm.patientBloodGroup} onChange={handleChange}>
              {['O+', 'O-', 'A+', 'A-', 'B+', 'B-', 'AB+', 'AB-'].map((bg) => (
                <option key={bg} value={bg}>{bg}</option>
              ))}
            </select>
          </div>

          <div className="form-group">
            <label>Blood Component</label>
            <select name="componentType" value={patientForm.componentType} onChange={handleChange}>
              <option value="WHOLE_BLOOD">Whole Blood</option>
              <option value="PRBC">Packed Red Blood Cells (PRBC)</option>
              <option value="PLATELETS">Platelets (SDP / RDP)</option>
              <option value="PLASMA">Fresh Frozen Plasma</option>
            </select>
          </div>
        </div>

        <div className="grid-2">
          <div className="form-group">
            <label>Hospital Name</label>
            <input type="text" name="hospitalName" required onChange={handleChange} placeholder="e.g. Government Rajaji Hospital, Madurai" />
          </div>

          <div className="form-group">
            <label>Ward / Bed Number</label>
            <input type="text" name="wardOrBed" required onChange={handleChange} placeholder="e.g. ICU Bed 4" />
          </div>
        </div>

        <div className="grid-2">
          <div className="form-group">
            <label>Units Needed</label>
            <input type="number" name="unitsNeeded" min="1" max="10" value={patientForm.unitsNeeded} onChange={handleChange} />
          </div>

          <div className="form-group">
            <label>Urgency Level</label>
            <select name="urgency" value={patientForm.urgency} onChange={handleChange}>
              <option value="NORMAL">Normal / Scheduled Surgery</option>
              <option value="EMERGENCY">Emergency (Immediate)</option>
            </select>
          </div>
        </div>

        <div className="form-group">
          <label>Upload Doctor-Signed Hospital Blood Requisition Slip (Image/PDF)</label>
          <input
            type="file"
            accept="image/*,.pdf"
            required
            onChange={(e) => setSlipFile(e.target.files[0])}
          />
        </div>

        <button type="submit" className="submit-btn">Submit Blood Request for Verification</button>
      </form>

      <div style={{ marginTop: '32px' }}>
        <div className="section-title">2. Medical Officer Verification Gatekeeper ({requests.length})</div>

        {!isDoctor && (
          <div style={{ background: '#fef9c3', border: '1px solid #facc15', padding: '10px 14px', borderRadius: '8px', fontSize: '13px', color: '#854d0e', marginBottom: '14px' }}>
            Note: Only the <strong>Medical Officer (doctor1)</strong> can verify or reject pending hospital slips.
          </div>
        )}

        {requests.map((req) => {
          const isCurrentMatch = matchedResult && matchedResult.request.requestId === req.requestId;

          return (
            <div
              key={req.requestId}
              style={{
                background: '#f8fafc',
                border: '1.5px solid #cbd5e1',
                borderRadius: '10px',
                padding: '16px',
                marginBottom: '12px'
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div>
                  <h3 style={{ margin: 0, color: '#0f172a' }}>
                    {req.patientName} — <span style={{ color: '#dc2626' }}>{req.patientBloodGroup}</span> ({req.unitsNeeded} Unit)
                  </h3>
                  <small style={{ color: '#475569' }}>
                    {req.hospitalName} ({req.wardOrBed}) | {req.componentType} | Ph: {req.attenderPhone}
                  </small>
                </div>
                <span
                  className="bag-pill"
                  style={{
                    background: req.verificationStatus === 'VERIFIED' ? '#dcfce7' : req.verificationStatus === 'REJECTED' ? '#fee2e2' : '#fef9c3',
                    color: req.verificationStatus === 'VERIFIED' ? '#166534' : req.verificationStatus === 'REJECTED' ? '#991b1b' : '#854d0e'
                  }}
                >
                  {req.verificationStatus.replace('_', ' ')}
                </span>
              </div>

              <div style={{ marginTop: '10px', display: 'flex', gap: '10px', alignItems: 'center', flexWrap: 'wrap' }}>
                <a
                  href={`${API_URL}` + req.requisitionSlipUrl}
                  target="_blank"
                  rel="noreferrer"
                  style={{ fontSize: '13.5px', fontWeight: 600, color: '#0284c7' }}
                >
                  View Uploaded Hospital Slip ↗
                </a>

                {req.verificationStatus === 'PENDING_VERIFICATION' && isDoctor && (
                  <>
                    <button
                      type="button"
                      onClick={() => handleVerifyAction(req.requestId, 'VERIFY')}
                      style={{ padding: '6px 14px', background: '#16a34a', color: '#fff', border: 'none', borderRadius: '6px', cursor: 'pointer', fontWeight: 600, width: 'auto', marginTop: 0 }}
                    >
                      Verify & Match Donors
                    </button>
                    <button
                      type="button"
                      onClick={() => handleVerifyAction(req.requestId, 'REJECT')}
                      style={{ padding: '6px 14px', background: '#dc2626', color: '#fff', border: 'none', borderRadius: '6px', cursor: 'pointer', fontWeight: 600, width: 'auto', marginTop: 0 }}
                    >
                      Reject Fake Request
                    </button>
                  </>
                )}
              </div>

              {isCurrentMatch && (
                <div style={{ marginTop: '14px', padding: '14px', background: '#f0fdf4', borderRadius: '8px', border: '1.5px solid #16a34a' }}>
                  <strong style={{ color: '#166534', fontSize: '14px' }}>
                    Matched Compatible & Eligible Donors ({matchedResult.donors.length}):
                  </strong>

                  {matchedResult.donors.length === 0 ? (
                    <p style={{ fontSize: '13px', color: '#475569', marginTop: '4px' }}>
                      No eligible donors registered yet for compatible blood groups.
                    </p>
                  ) : (
                    <ul style={{ marginTop: '6px', paddingLeft: '18px', fontSize: '13.5px' }}>
                      {matchedResult.donors.map((d) => (
                        <li key={d.donorId}>
                          <strong>{d.fullName}</strong> ({d.bloodGroup}) — Ph: {d.phone} — Bag: {d.recommendedBag}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>

    </div>
  );
}

export default PatientPortal;

