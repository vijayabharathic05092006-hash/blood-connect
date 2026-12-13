const express = require('express');
const cors = require('cors');
const mongoose = require('mongoose');
const multer = require('multer');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const jwt = require('jsonwebtoken');
const { v4: uuidv4 } = require('uuid');
require('dotenv').config();

const app = express();
app.use(cors());
app.use(express.json());

const JWT_SECRET = process.env.JWT_SECRET || 'bloodconnect_madurai_secret_2026';

const uploadsDir = path.join(__dirname, 'uploads');
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir);
}
app.use('/uploads', express.static(uploadsDir));

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, 'uploads/'),
  filename: (req, file, cb) => cb(null, Date.now() + '-' + file.originalname.replace(/\s+/g, '_'))
});
const upload = multer({ storage });

mongoose.connect(process.env.MONGO_URI)
  .then(() => console.log('Connected to MongoDB Atlas!'))
  .catch((err) => console.log('MongoDB Error:', err));

const donorSchema = new mongoose.Schema({
  donorId: { type: String, unique: true },
  fullName: String,
  phone: String,
  bloodGroup: String,
  age: Number,
  weightKg: Number,
  gender: String,
  recommendedBag: String,
  status: { type: String, default: 'ELIGIBLE_FOR_CAMP_VITALS' },
  nextEligibleDate: { type: String, default: null },
  createdAt: { type: Date, default: Date.now }
});

const donationSchema = new mongoose.Schema({
  donationId: { type: String, unique: true },
  donorId: String,
  donorName: String,
  bloodGroup: String,
  bagBarcode: { type: String, unique: true },
  volume: String,
  vitals: {
    hemoglobin: Number,
    bpSystolic: Number,
    bpDiastolic: Number,
    pulse: Number,
    temperature: Number
  },
  doctorName: String,
  nextEligibleDate: String,
  createdAt: { type: Date, default: Date.now }
});

const bloodRequestSchema = new mongoose.Schema({
  requestId: { type: String, unique: true },
  patientName: String,
  attenderPhone: String,
  patientBloodGroup: String,
  componentType: { type: String, default: 'WHOLE_BLOOD' },
  unitsNeeded: Number,
  hospitalName: String,
  wardOrBed: String,
  urgency: { type: String, default: 'NORMAL' },
  requisitionSlipUrl: String,
  slipFileHash: String,
  verificationStatus: { type: String, default: 'PENDING_VERIFICATION' },
  verifiedByStaff: { type: String, default: null },
  rejectionReason: { type: String, default: null },
  matchedDonorsCount: { type: Number, default: 0 },
  createdAt: { type: Date, default: Date.now }
});

const Donor = mongoose.model('Donor', donorSchema);
const Donation = mongoose.model('Donation', donationSchema);
const BloodRequest = mongoose.model('BloodRequest', bloodRequestSchema);

const addDays = (dateStr, days) => {
  const date = new Date(dateStr);
  date.setDate(date.getDate() + days);
  return date;
};

const RBC_COMPATIBILITY = {
  'O-': ['O-'],
  'O+': ['O+', 'O-'],
  'A-': ['A-', 'O-'],
  'A+': ['A+', 'A-', 'O+', 'O-'],
  'B-': ['B-', 'O-'],
  'B+': ['B+', 'B-', 'O+', 'O-'],
  'AB-': ['AB-', 'A-', 'B-', 'O-'],
  'AB+': ['AB+', 'AB-', 'A+', 'A-', 'B+', 'B-', 'O+', 'O-']
};

app.get('/', (req, res) => res.send('BloodConnect Backend API is Running!'));

const STAFF_ACCOUNTS = [
  { username: 'nurse1', password: '123', role: 'CAMP_NURSE', name: 'Nurse Anitha' },
  { username: 'doctor1', password: '123', role: 'MEDICAL_OFFICER', name: 'Dr. Meenakshi' }
];

app.post('/api/auth/login', (req, res) => {
  const cleanUser = (req.body.username || '').trim().toLowerCase();
  const cleanPass = (req.body.password || '').trim();
  const staff = STAFF_ACCOUNTS.find((u) => u.username === cleanUser && u.password === cleanPass);

  if (!staff) {
    return res.status(401).json({ error: 'Invalid staff credentials.' });
  }

  const token = jwt.sign(
    { username: staff.username, role: staff.role, name: staff.name },
    JWT_SECRET,
    { expiresIn: '12h' }
  );

  return res.json({
    token,
    user: { username: staff.username, role: staff.role, name: staff.name }
  });
});

const verifyStaffToken = (req, res, next) => {
  const authHeader = req.headers.authorization;
  if (!authHeader) {
    return res.status(401).json({ error: 'Doctor or Nurse login required first.' });
  }
  const token = authHeader.split(' ')[1];
  try {
    req.staffUser = jwt.verify(token, JWT_SECRET);
    next();
  } catch {
    return res.status(403).json({ error: 'Session expired. Please log in again.' });
  }
};

app.post('/api/donors/check-eligibility', async (req, res) => {
  try {
    const {
      fullName, phone, bloodGroup, age, weightKg, gender,
      isFirstTime, hasPermanentCondition, lastDonationDate,
      tattooOrPiercingDate, surgeryDate, vaccineDate
    } = req.body;

    const reasons = [];
    let nextEligibleDate = null;
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const trackLatestDate = (dateObj) => {
      if (!nextEligibleDate || dateObj > nextEligibleDate) nextEligibleDate = dateObj;
    };

    const existingDonor = await Donor.findOne({ phone }).sort({ createdAt: -1 });
    if (existingDonor && existingDonor.nextEligibleDate && today < new Date(existingDonor.nextEligibleDate)) {
      return res.json({
        donorId: existingDonor.donorId,
        status: 'TEMPORARILY_DEFERRED',
        reasons: ['You donated recently and are in your mandatory recovery cooldown period.'],
        nextEligibleDate: existingDonor.nextEligibleDate
      });
    }

    const maxAge = isFirstTime ? 60 : 65;
    if (!age || Number(age) < 18 || Number(age) > maxAge) reasons.push('Age must be between 18 and ' + maxAge + ' years.');
    if (!weightKg || Number(weightKg) < 45) reasons.push('Minimum body weight required is 45 kg.');
    if (hasPermanentCondition) reasons.push('Permanent medical deferral criteria met.');

    if (lastDonationDate) {
      const gapDays = gender === 'female' ? 120 : 90;
      const eligibleOn = addDays(lastDonationDate, gapDays);
      if (today < eligibleOn) {
        reasons.push('Must wait ' + gapDays + ' days since your last donation.');
        trackLatestDate(eligibleOn);
      }
    }
    if (tattooOrPiercingDate) {
      const eligibleOn = addDays(tattooOrPiercingDate, 365);
      if (today < eligibleOn) {
        reasons.push('12-month waiting period required after a tattoo or piercing.');
        trackLatestDate(eligibleOn);
      }
    }
    if (surgeryDate) {
      const eligibleOn = addDays(surgeryDate, 365);
      if (today < eligibleOn) {
        reasons.push('12-month waiting period required after major surgery.');
        trackLatestDate(eligibleOn);
      }
    }
    if (vaccineDate) {
      const eligibleOn = addDays(vaccineDate, 14);
      if (today < eligibleOn) {
        reasons.push('14-day waiting period required after vaccination.');
        trackLatestDate(eligibleOn);
      }
    }

    const donorId = uuidv4();

    if (reasons.length > 0) {
      return res.json({
        donorId,
        status: hasPermanentCondition || Number(age) > maxAge ? 'PERMANENTLY_INELIGIBLE' : 'TEMPORARILY_DEFERRED',
        reasons,
        nextEligibleDate: nextEligibleDate ? nextEligibleDate.toISOString().split('T')[0] : null
      });
    }

    const recommendedBag = Number(weightKg) >= 55 ? '450 mL' : '350 mL';
    const newDonor = await Donor.create({
      donorId,
      fullName,
      phone,
      bloodGroup,
      age: Number(age),
      weightKg: Number(weightKg),
      gender,
      recommendedBag,
      status: 'ELIGIBLE_FOR_CAMP_VITALS'
    });

    return res.status(201).json({
      ...newDonor.toObject(),
      qrPayload: JSON.stringify({
        donorId,
        fullName,
        bloodGroup,
        recommendedBag,
        status: 'PRE_SCREEN_PASSED'
      })
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/donors/:donorId', async (req, res) => {
  try {
    const donor = await Donor.findOne({ donorId: req.params.donorId });
    if (!donor) return res.status(404).json({ error: 'Donor not found in MongoDB.' });
    res.json(donor);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/camps/complete-screening', verifyStaffToken, async (req, res) => {
  try {
    if (req.staffUser.role !== 'MEDICAL_OFFICER' && req.staffUser.role !== 'CAMP_NURSE') {
      return res.status(403).json({ error: 'Only Medical Officer or Camp Nurse can approve donations.' });
    }

    const {
      donorId, hemoglobin, bpSystolic, bpDiastolic,
      pulse, temperature, doctorName, doctorApproved, bagBarcode
    } = req.body;

    const donor = await Donor.findOne({ donorId });
    if (!donor) return res.status(404).json({ error: 'Donor record not found.' });

    if (donor.status === 'DONATED_COOLDOWN_ACTIVE') {
      return res.status(400).json({ error: 'Donor already donated. Next eligible on ' + donor.nextEligibleDate + '.' });
    }

    const vitalErrors = [];
    if (!hemoglobin || Number(hemoglobin) < 12.5) vitalErrors.push('Hemoglobin (' + hemoglobin + ' g/dL) is below 12.5 g/dL.');
    if (!bpSystolic || Number(bpSystolic) < 100 || Number(bpSystolic) > 140) vitalErrors.push('Systolic BP must be 100–140 mmHg.');
    if (!bpDiastolic || Number(bpDiastolic) < 60 || Number(bpDiastolic) > 90) vitalErrors.push('Diastolic BP must be 60–90 mmHg.');
    if (!pulse || Number(pulse) < 60 || Number(pulse) > 100) vitalErrors.push('Pulse must be 60–100 bpm.');
    if (!temperature || Number(temperature) > 37.5) vitalErrors.push('Temperature exceeds normal limit.');
    if (!doctorApproved) vitalErrors.push('Clinical clearance approval checkbox is mandatory.');
    if (!bagBarcode || bagBarcode.trim() === '') vitalErrors.push('Blood Bag Barcode is required.');

    if (vitalErrors.length > 0) {
      donor.status = 'DEFERRED_AT_CAMP';
      await donor.save();
      return res.status(200).json({ status: 'DEFERRED_AT_CAMP', reasons: vitalErrors });
    }


const gapDays = donor.gender === 'female' ? 120 : 90;
const nextEligibleStr = addDays(new Date().toISOString(), gapDays).toISOString().split('T')[0];
donor.status = 'DONATED_COOLDOWN_ACTIVE';
donor.nextEligibleDate = nextEligibleStr;
await donor.save();
const donationRecord = await Donation.create({
donationId: uuidv4(),
donorId: donor.donorId,
donorName: donor.fullName,
bloodGroup: donor.bloodGroup,
bagBarcode: bagBarcode.trim(),
volume: donor.recommendedBag,
vitals: { hemoglobin, bpSystolic, bpDiastolic, pulse, temperature },
doctorName: doctorName || req.staffUser.name,
nextEligibleDate: nextEligibleStr
});
return res.status(201).json({
status: 'DONATION_COMPLETED',
message: 'Donation approved & linked to blood bag!',
donationRecord
});
} catch (err) {
res.status(500).json({ error: err.message });
}
});
app.post('/api/patients/request', upload.single('requisitionSlip'), async (req, res) => {
try {
const {
patientName, attenderPhone, patientBloodGroup,
componentType, unitsNeeded, hospitalName, wardOrBed, urgency
} = req.body;
if (!req.file) {
return res.status(400).json({ error: 'Official Hospital Blood Requisition Slip is mandatory.' });
}
const fileBuffer = fs.readFileSync(req.file.path);
const slipFileHash = crypto.createHash('sha256').update(fileBuffer).digest('hex');
const duplicateSlip = await BloodRequest.findOne({ slipFileHash });
if (duplicateSlip) {
fs.unlinkSync(req.file.path);
return res.status(400).json({
error: 'Anti-Fraud Alert: This exact hospital requisition slip was already used for another request.'
});
}
const newRequest = await BloodRequest.create({
requestId: uuidv4(),
patientName,
attenderPhone,
patientBloodGroup,
componentType: componentType || 'WHOLE_BLOOD',
unitsNeeded: Number(unitsNeeded),
hospitalName,
wardOrBed,
urgency: urgency || 'NORMAL',
requisitionSlipUrl: '/uploads/' + req.file.filename,
slipFileHash,
verificationStatus: 'PENDING_VERIFICATION'
});
return res.status(201).json({
message: 'Request saved! Awaiting Medical Officer or Nurse verification before donor matching.',
request: newRequest
});
} catch (err) {
res.status(500).json({ error: err.message });
}
});
app.patch('/api/patients/verify/:requestId', verifyStaffToken, async (req, res) => {
try {
if (req.staffUser.role !== 'MEDICAL_OFFICER' && req.staffUser.role !== 'CAMP_NURSE') {
return res.status(403).json({ error: 'Only Medical Officer or Camp Nurse can verify or reject patient requests.' });
}
const { action, verifiedByStaff, rejectionReason } = req.body;
const bloodReq = await BloodRequest.findOne({ requestId: req.params.requestId });
if (!bloodReq) return res.status(404).json({ error: 'Blood request not found.' });
if (action === 'REJECT') {
bloodReq.verificationStatus = 'REJECTED';
bloodReq.verifiedByStaff = verifiedByStaff || req.staffUser.name;
bloodReq.rejectionReason = rejectionReason || 'Invalid or unverified hospital slip.';
await bloodReq.save();
return res.json({ message: 'Fake/Invalid request rejected.', request: bloodReq });
}
const compatibleGroups = RBC_COMPATIBILITY[bloodReq.patientBloodGroup] || [bloodReq.patientBloodGroup];
const matchedDonors = await Donor.find({
bloodGroup: { $in: compatibleGroups },
status: 'ELIGIBLE_FOR_CAMP_VITALS'
}).select('donorId fullName phone bloodGroup recommendedBag');
bloodReq.verificationStatus = 'VERIFIED';
bloodReq.verifiedByStaff = verifiedByStaff || req.staffUser.name;
bloodReq.matchedDonorsCount = matchedDonors.length;
await bloodReq.save();
return res.json({
message: 'Patient verified by ' + req.staffUser.name + '! Found ' + matchedDonors.length + ' compatible eligible donor(s).',
request: bloodReq,
matchedDonors
});
} catch (err) {
res.status(500).json({ error: err.message });
}
});
app.get('/api/patients/requests', async (req, res) => {
const requests = await BloodRequest.find().sort({ createdAt: -1 });
res.json(requests);
});
app.get('/api/donors', async (req, res) => res.json(await Donor.find().sort({ createdAt: -1 })));
app.get('/api/donations', async (req, res) => res.json(await Donation.find().sort({ createdAt: -1 })));
app.get('/api/inventory/summary', async (req, res) => {
try {
const allGroups = ['O+', 'O-', 'A+', 'A-', 'B+', 'B-', 'AB+', 'AB-'];
const donations = await Donation.find();
const verifiedRequests = await BloodRequest.find({ verificationStatus: 'VERIFIED' });
const inventory = allGroups.map((group) => {
const collectedUnits = donations.filter((d) => d.bloodGroup === group).length;
const reservedUnits = verifiedRequests
.filter((r) => r.patientBloodGroup === group)
.reduce((sum, r) => sum + (r.unitsNeeded || 0), 0);
return {
bloodGroup: group,
collectedUnits,
reservedUnits,
availableUnits: Math.max(0, collectedUnits - reservedUnits)
};
});
res.json(inventory);
} catch (err) {
res.status(500).json({ error: err.message });
}
});
app.get('/api/reports/monthly', async (req, res) => {
try {
const monthParam = req.query.month || new Date().toISOString().slice(0, 7);
const [year, month] = monthParam.split('-').map(Number);
const startDate = new Date(year, month - 1, 1);
const endDate = new Date(year, month, 1);
const donors = await Donor.find({ createdAt: { $gte: startDate, $lt: endDate } });
const donations = await Donation.find({ createdAt: { $gte: startDate, $lt: endDate } });
const requests = await BloodRequest.find({ createdAt: { $gte: startDate, $lt: endDate } });
const totalVolumeMl = donations.reduce((sum, d) => sum + (d.volume === '450 mL' ? 450 : 350), 0);
const allGroups = ['O+', 'O-', 'A+', 'A-', 'B+', 'B-', 'AB+', 'AB-'];
const groupBreakdown = allGroups.map((bg) => ({
bloodGroup: bg,
donationsCount: donations.filter((d) => d.bloodGroup === bg).length,
requestsCount: requests.filter((r) => r.patientBloodGroup === bg && r.verificationStatus === 'VERIFIED').length
}));
res.json({
month: monthParam,
summary: {
totalScreenedDonors: donors.length,
deferredAtCamp: donors.filter((d) => d.status === 'DEFERRED_AT_CAMP').length,
successfulDonations: donations.length,
totalVolumeMl,
verifiedPatientRequests: requests.filter((r) => r.verificationStatus === 'VERIFIED').length,
rejectedFakeRequests: requests.filter((r) => r.verificationStatus === 'REJECTED').length
},
groupBreakdown,
donationsList: donations
});
} catch (err) {
res.status(500).json({ error: err.message });
}
});
const PORT = process.env.PORT || 5000;
app.listen(PORT, () => console.log('Backend running on http://localhost:' + PORT));