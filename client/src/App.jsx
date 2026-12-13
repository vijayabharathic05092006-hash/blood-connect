import { API_URL } from './api';
import { useState, useEffect } from 'react';
import axios from 'axios';
import { QRCodeCanvas } from 'qrcode.react';
import { translations } from './translations';
import StaffLoginBar from './StaffLoginBar.jsx';
import CampStaff from './CampStaff';
import PatientPortal from './PatientPortal';
import BloodInventory from './BloodInventory';
import './App.css';

function App() {
  const [lang, setLang] = useState('en');
  const t = translations[lang] || translations.en;

  const [staffUser, setStaffUser] = useState(() => {
    const savedToken = localStorage.getItem('bc_token');
    const savedUser = localStorage.getItem('bc_user');
    if (savedToken) {
      axios.defaults.headers.common['Authorization'] = 'Bearer ' + savedToken;
    }
    try {
      return savedUser ? JSON.parse(savedUser) : null;
    } catch {
      return null;
    }
  });

  const [activeTab, setActiveTab] = useState('donor');

  useEffect(() => {
    if (!staffUser) {
      setActiveTab('donor');
    } else {
      setActiveTab('camp');
    }
  }, [staffUser]);

  const [formData, setFormData] = useState({
    fullName: '',
    phone: '',
    bloodGroup: 'O+',
    age: '',
    weightKg: '',
    gender: 'male',
    isFirstTime: false,
    hasPermanentCondition: false,
    lastDonationDate: '',
    tattooOrPiercingDate: '',
    surgeryDate: '',
    vaccineDate: ''
  });

  const [result, setResult] = useState(null);

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setFormData({
      ...formData,
      [name]: type === 'checkbox' ? checked : value
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      const response = await axios.post(`${API_URL}/api/donors/check-eligibility`, formData);
      setResult(response.data);
    } catch (error) {
      alert('Error connecting to backend server. Make sure server is running on port 5000.');
    }
  };

  const visibleTabs = !staffUser
    ? [
        { id: 'donor', label: t.tabDonor },
        { id: 'patient', label: t.tabPatient },
        { id: 'camp', label: 'Medical Officer Login' }
      ]
    : [
        { id: 'camp', label: 'Camp Vitals & Bag Desk' },
        { id: 'patient', label: 'Verify Patient Requests' },
        { id: 'inventory', label: 'Blood Stock & Monthly Report' }
      ];

  return (
    <div className="page-wrapper">
      <div className="container">
        <div className="header-banner">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
            <span className="header-badge" style={{ marginBottom: 0 }}>
              {staffUser ? `MEDICAL OFFICER — ${staffUser.name}` : t.badge}
            </span>
            <button
              type="button"
              onClick={() => setLang(lang === 'en' ? 'ta' : 'en')}
              style={{
                width: 'auto',
                marginTop: 0,
                padding: '5px 14px',
                fontSize: '13px',
                fontWeight: 700,
                background: '#ffffff',
                color: '#b91c1c',
                borderRadius: '999px',
                border: 'none',
                cursor: 'pointer'
              }}
            >
              {lang === 'en' ? 'தமிழ்' : 'English'}
            </button>
          </div>

          <h1>{t.title}</h1>
          <p>{t.subtitle}</p>

          <div style={{ display: 'flex', gap: '10px', marginTop: '18px', flexWrap: 'wrap' }}>
            {visibleTabs.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                style={{
                  padding: '8px 16px',
                  borderRadius: '8px',
                  border: 'none',
                  fontWeight: 600,
                  cursor: 'pointer',
                  background: activeTab === tab.id ? '#ffffff' : 'rgba(255,255,255,0.2)',
                  color: activeTab === tab.id ? '#b91c1c' : '#ffffff'
                }}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="form-body">
          {(staffUser || activeTab === 'camp') && (
            <StaffLoginBar staffUser={staffUser} setStaffUser={setStaffUser} />
          )}

          {activeTab === 'donor' && (
            <>
              <form onSubmit={handleSubmit}>
                <div className="section-title">{t.secPersonal}</div>

                <div className="grid-2">
                  <div className="form-group">
                    <label>{t.fullName}</label>
                    <input type="text" name="fullName" required onChange={handleChange} placeholder="e.g. Vijay Kumar" />
                  </div>

                  <div className="form-group">
                    <label>{t.phone}</label>
                    <input type="tel" name="phone" required onChange={handleChange} placeholder="10-digit mobile number" />
                  </div>
                </div>

                <div className="grid-2">
                  <div className="form-group">
                    <label>{t.bloodGroup}</label>
                    <select name="bloodGroup" value={formData.bloodGroup} onChange={handleChange}>
                      {['O+', 'O-', 'A+', 'A-', 'B+', 'B-', 'AB+', 'AB-'].map((bg) => (
                        <option key={bg} value={bg}>{bg}</option>
                      ))}
                    </select>
                  </div>

                  <div className="form-group">
                    <label>{t.gender}</label>
                    <select name="gender" value={formData.gender} onChange={handleChange}>
                      <option value="male">{t.male}</option>
                      <option value="female">{t.female}</option>
                    </select>
                  </div>
                </div>

                <div className="grid-2">
                  <div className="form-group">
                    <label>{t.age}</label>
                    <input type="number" name="age" required onChange={handleChange} placeholder="18 - 65" />
                  </div>

                  <div className="form-group">
                    <label>{t.weight}</label>
                    <input type="number" name="weightKg" required onChange={handleChange} placeholder="Minimum 45 kg" />
                  </div>
                </div>

                <div className="section-title">{t.secMedical}</div>

                <div className="checkbox-card">
                  <input type="checkbox" id="isFirstTime" name="isFirstTime" onChange={handleChange} />
                  <label htmlFor="isFirstTime">{t.firstTime}</label>
                </div>

                <div className="checkbox-card">
                  <input type="checkbox" id="hasPermanentCondition" name="hasPermanentCondition" onChange={handleChange} />
                  <label htmlFor="hasPermanentCondition">{t.permCond}</label>
                </div>

                <div className="grid-2">
                  <div className="form-group">
                    <label>{t.lastDonation}</label>
                    <input type="date" name="lastDonationDate" onChange={handleChange} />
                  </div>

                  <div className="form-group">
                    <label>{t.tattooDate}</label>
                    <input type="date" name="tattooOrPiercingDate" onChange={handleChange} />
                  </div>
                </div>

                <div className="grid-2">
                  <div className="form-group">
                    <label>{t.surgeryDate}</label>
                    <input type="date" name="surgeryDate" onChange={handleChange} />
                  </div>

                  <div className="form-group">
                    <label>{t.vaccineDate}</label>
                    <input type="date" name="vaccineDate" onChange={handleChange} />
                  </div>
                </div>

                <button type="submit" className="submit-btn">{t.submitDonor}</button>
              </form>

              {result && result.status === 'ELIGIBLE_FOR_CAMP_VITALS' && (
                <div className="result-card eligible">
                  <h2>{t.eligibleTitle}</h2>
                  <div className="bag-pill">Recommended Bag: {result.recommendedBag}</div>
                  <p style={{ fontSize: '14px', color: '#166534' }}>
                    Present this QR Pass at the camp desk for your Hemoglobin (≥ 12.5 g/dL) & BP check:
                  </p>
                  <div className="qr-box">
                    <QRCodeCanvas value={result.qrPayload} size={180} />
                  </div>
                  <div>
                    <small style={{ color: '#475569' }}>Donor ID: {result.donorId}</small>
                  </div>
                </div>
              )}

              {result && result.status !== 'ELIGIBLE_FOR_CAMP_VITALS' && (
                <div className="result-card ineligible">
                  <h2>{t.ineligibleTitle} ({result.status.replace(/_/g, ' ')})</h2>
                  <ul>
                    {(result.reasons || []).map((r, i) => <li key={i}>{r}</li>)}
                  </ul>
                  {result.nextEligibleDate && (
                    <p style={{ color: '#991b1b', fontSize: '14px' }}>
                      <strong>Next Eligible Date:</strong> {result.nextEligibleDate}
                    </p>
                  )}
                </div>
              )}
            </>
          )}

          {activeTab === 'camp' && staffUser && <CampStaff staffUser={staffUser} />}
          {activeTab === 'patient' && <PatientPortal staffUser={staffUser} />}
          {activeTab === 'inventory' && <BloodInventory />}
        </div>
      </div>
    </div>
  );
}

export default App;

