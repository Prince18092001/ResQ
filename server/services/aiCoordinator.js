const crypto = require('crypto');
const path = require('path');
const { pathToFileURL } = require('url');
const jpeg = require('jpeg-js');
const { PNG } = require('pngjs');
const Hospital = require('../models/Hospital');
const Ambulance = require('../models/Ambulance');
const FireTruck = require('../models/FireTruck');
const RescueTeam = require('../models/RescueTeam');
const PoliceStation = require('../models/PoliceStation');
const Incident = require('../models/Incident');

const EMERGENCY_VISUAL_LABELS = [
  'a real emergency scene with fire, flames, burning building, or thick smoke',
  'a real emergency car crash, vehicle collision, or damaged vehicle on road',
  'a flooded street, submerged cars, or natural disaster rescue scene',
  'a medical emergency, injured person, bleeding wound, or ambulance stretcher',
  'a structural building collapse, rubble, debris, or hazardous leak',
  'a street crime, violent altercation, or active police emergency response',
];

const NON_EMERGENCY_VISUAL_LABELS = [
  'a calm webcam selfie or portrait of a person sitting indoors',
  'a normal empty room, plain wall, ceiling, desk, or indoor home background',
  'a computer monitor, laptop screen, phone screen, or web dashboard screenshot',
  'a random everyday object, keyboard, mug, or calm non-emergency scene',
  'a cartoon, illustration, meme, or synthetic graphic',
];

const ALL_CLIP_LABELS = [...EMERGENCY_VISUAL_LABELS, ...NON_EMERGENCY_VISUAL_LABELS];

let visionClassifierPromise = null;
let RawImageClass = null;

async function getVisionClassifier() {
  if (process.env.DISABLE_LOCAL_CLIP === 'true') {
    return null;
  }
  if (visionClassifierPromise) return visionClassifierPromise;

  visionClassifierPromise = (async () => {
    try {
      const transformersEntry = pathToFileURL(
        path.resolve(__dirname, '../node_modules/@huggingface/transformers/dist/transformers.node.mjs')
      ).href;
      const { pipeline, RawImage, env } = await import(transformersEntry);
      if (process.env.TRANSFORMERS_OFFLINE === 'true') {
        env.allowRemoteModels = false;
      }
      RawImageClass = RawImage;
      console.log('[Visual AI] Loading quantized CLIP model (Xenova/clip-vit-base-patch32, q8)...');
      const clf = await pipeline('zero-shot-image-classification', 'Xenova/clip-vit-base-patch32', {
        dtype: 'q8',
      });
      console.log('[Visual AI] CLIP neural vision classifier ready.');
      return clf;
    } catch (err) {
      console.warn('[Visual AI] Could not load CLIP model, falling back to pixel forensics:', err.message);
      visionClassifierPromise = null;
      return null;
    }
  })();

  return visionClassifierPromise;
}

function toRad(deg) {
  return (deg * Math.PI) / 180;
}

function haversineKm(lat1, lng1, lat2, lng2) {
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Number((R * c).toFixed(2));
}

function parseDataUrl(dataUrl) {
  if (typeof dataUrl !== 'string') return null;
  const match = dataUrl.match(/^data:(image\/(?:jpeg|jpg|png|webp));base64,([A-Za-z0-9+/=]+)$/i);
  if (!match) return null;
  const mimeType = match[1].toLowerCase() === 'image/jpg' ? 'image/jpeg' : match[1].toLowerCase();
  const buffer = Buffer.from(match[2], 'base64');
  return { mimeType, buffer };
}

function decodePixels(mimeType, buffer) {
  if (mimeType === 'image/jpeg') {
    const decoded = jpeg.decode(buffer, { useTArray: true });
    return { width: decoded.width, height: decoded.height, data: decoded.data };
  }
  if (mimeType === 'image/png') {
    const decoded = PNG.sync.read(buffer);
    return { width: decoded.width, height: decoded.height, data: decoded.data };
  }
  return null;
}

/**
 * Optional Gemini Vision call if GEMINI_API_KEY is configured in server/.env.
 * Receives ONLY the captured live image (zero user text) to evaluate scene authenticity.
 */
async function evaluateWithGeminiVision(mimeType, base64Data) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return null;

  try {
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${apiKey}`;
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [
          {
            parts: [
              {
                text: 'Analyze ONLY this live camera photo for an emergency coordination system. Determine whether it depicts a genuine real-world emergency incident (fire/smoke, vehicle crash, flood, medical injury, structural collapse, crime) versus a fake/prank/non-emergency photo (selfie, person sitting calmly indoors, plain wall, desk, computer screen, blank frame). Reply strictly in JSON: {"fakeProbability": <integer 0-100>, "reasons": [<short visual reason strings>]}',
              },
              {
                inline_data: {
                  mime_type: mimeType,
                  data: base64Data,
                },
              },
            ],
          },
        ],
      }),
    });

    if (!response.ok) return null;
    const json = await response.json();
    const rawText = json?.candidates?.[0]?.content?.parts?.[0]?.text || '';
    const jsonMatch = rawText.match(/\{[\s\S]*\}/);
    if (!jsonMatch) return null;
    const parsed = JSON.parse(jsonMatch[0]);
    if (typeof parsed.fakeProbability === 'number') {
      return {
        fakeProbability: Math.max(1, Math.min(99, Math.round(parsed.fakeProbability))),
        reasons: Array.isArray(parsed.reasons) ? parsed.reasons.slice(0, 4) : [],
      };
    }
    return null;
  } catch {
    return null;
  }
}

/**
 * Evaluates incident authenticity SOLELY from the live camera image and capture metadata.
 * Combines:
 *  1) Local Neural CLIP Zero-Shot Scene Classification (Emergency vs Selfie/Indoor/Screen/Fake)
 *  2) Pixel-Level Visual Forensics (Obstructed/Blank/Contrast/Sharpness)
 *  3) Duplicate Image Replay Hash & Live Capture Freshness
 *  4) Optional Gemini Vision API if GEMINI_API_KEY is set
 * User-written text (title, description, severity, etc.) is NEVER used.
 */
async function analyzeImageAuthenticity({ liveImage, imageMeta = {} }) {
  const parsed = parseDataUrl(liveImage);
  if (!parsed) {
    throw new Error('Invalid or missing live camera photo');
  }

  const { mimeType, buffer } = parsed;
  const imageHash = crypto.createHash('sha256').update(buffer).digest('hex');
  const duplicateCount = await Incident.countDocuments({ imageHash });

  let forensicPenalty = 0;
  let forensicHardFake = false;
  const reasons = [];
  let width = Number(imageMeta.width) || 0;
  let height = Number(imageMeta.height) || 0;

  // 1. Live Capture Source & Freshness
  if (imageMeta.captureSource !== 'LIVE_CAMERA') {
    forensicPenalty += 35;
    reasons.push('Photo capture source could not be verified as live camera stream');
  }

  if (imageMeta.capturedAt) {
    const ageMs = Math.abs(Date.now() - new Date(imageMeta.capturedAt).getTime());
    if (ageMs > 10 * 60 * 1000) {
      forensicPenalty += 25;
      reasons.push('Capture timestamp is stale (>10 minutes old)');
    }
  }

  // 2. Duplicate Image Replay Check
  if (duplicateCount > 0) {
    forensicPenalty += 45;
    reasons.push(`Duplicate image hash detected (${duplicateCount} prior report(s) used this exact photo)`);
  }

  // 3. Pixel-Level Visual Forensics
  const decoded = decodePixels(mimeType, buffer);
  if (decoded && decoded.data && decoded.width > 0 && decoded.height > 0) {
    width = decoded.width;
    height = decoded.height;
    const { data } = decoded;
    const totalPixels = width * height;

    const stride = Math.max(1, Math.floor(totalPixels / 12000));
    let samples = 0;
    let lumSum = 0;
    let lumSqSum = 0;
    let darkPixels = 0;
    let brightPixels = 0;
    let edgeSum = 0;
    let lowGradientPixels = 0;
    let skinTonePixels = 0;
    let prevLum = null;

    for (let p = 0; p < totalPixels; p += stride) {
      const idx = p * 4;
      const r = data[idx];
      const g = data[idx + 1];
      const b = data[idx + 2];
      const lum = 0.299 * r + 0.587 * g + 0.114 * b;

      lumSum += lum;
      lumSqSum += lum * lum;
      if (lum < 18) darkPixels += 1;
      if (lum > 245) brightPixels += 1;
      if (r > 85 && g > 40 && b > 20 && r > g && r > b && Math.abs(r - g) > 15) {
        skinTonePixels += 1;
      }
      if (prevLum !== null) {
        const diff = Math.abs(lum - prevLum);
        edgeSum += diff;
        if (diff < 4) lowGradientPixels += 1;
      }
      prevLum = lum;
      samples += 1;
    }

    const meanLum = lumSum / Math.max(1, samples);
    const variance = Math.max(0, lumSqSum / Math.max(1, samples) - meanLum * meanLum);
    const stdDevLum = Math.sqrt(variance);
    const avgEdge = edgeSum / Math.max(1, samples - 1);
    const darkRatio = darkPixels / Math.max(1, samples);
    const brightRatio = brightPixels / Math.max(1, samples);
    const smoothBgRatio = lowGradientPixels / Math.max(1, samples - 1);
    const skinRatio = skinTonePixels / Math.max(1, samples);

    if (width < 160 || height < 120) {
      forensicPenalty += 25;
      reasons.push(`Low image resolution (${width}x${height}) insufficient for visual verification`);
    }

    if (darkRatio > 0.85 || brightRatio > 0.88 || stdDevLum < 10 || avgEdge < 2.0) {
      forensicHardFake = true;
      forensicPenalty += 85;
      reasons.push(
        `Camera frame obstructed or flat/blank (luminance σ=${stdDevLum.toFixed(1)}, edge=${avgEdge.toFixed(1)})`
      );
    } else if (smoothBgRatio > 0.65 && skinRatio > 0.08) {
      forensicPenalty += 62;
      reasons.push(
        `Indoor portrait / uniform wall pattern detected (${Math.round(smoothBgRatio * 100)}% smooth background)`
      );
    }
  } else if (buffer.length < 3000) {
    forensicPenalty += 35;
    reasons.push('Captured image payload abnormally small');
  }

  // 4. Neural CLIP Semantic Scene Verification
  let fakeScore = null;
  const classifier = await getVisionClassifier();
  if (classifier && decoded && decoded.data && RawImageClass) {
    try {
      const rawImg = new RawImageClass(new Uint8ClampedArray(decoded.data), decoded.width, decoded.height, 4);
      const resizedImg = await rawImg.resize(256, 256);
      const clipResults = await classifier(resizedImg, ALL_CLIP_LABELS);

      let emergencyProb = 0;
      let nonEmergencyProb = 0;
      let topEmergency = { label: '', score: 0 };
      let topNonEmergency = { label: '', score: 0 };

      for (const item of clipResults) {
        if (EMERGENCY_VISUAL_LABELS.includes(item.label)) {
          emergencyProb += item.score;
          if (item.score > topEmergency.score) topEmergency = item;
        } else {
          nonEmergencyProb += item.score;
          if (item.score > topNonEmergency.score) topNonEmergency = item;
        }
      }

      const clipFakePct = Math.round(nonEmergencyProb * 100);
      fakeScore = clipFakePct + forensicPenalty;

      if (nonEmergencyProb >= 0.5) {
        reasons.unshift(
          `Visual AI detected non-emergency scene: "${topNonEmergency.label}" (${Math.round(
            topNonEmergency.score * 100
          )}% confidence; emergency cues ${Math.round(emergencyProb * 100)}%)`
        );
      } else {
        reasons.unshift(
          `Visual AI matched emergency scene: "${topEmergency.label}" (${Math.round(
            topEmergency.score * 100
          )}% confidence)`
        );
      }
    } catch (clipErr) {
      console.warn('[Visual AI] CLIP inference error:', clipErr.message);
    }
  }

  const clipUsed = fakeScore !== null;

  // 5. Optional Gemini Vision integration (image-only, 0 MB local RAM)
  const base64Data = liveImage.split(',')[1];
  const visionResult = await evaluateWithGeminiVision(mimeType, base64Data);
  if (visionResult) {
    if (clipUsed) {
      fakeScore = Math.round(fakeScore * 0.4 + visionResult.fakeProbability * 0.6);
    } else {
      fakeScore = visionResult.fakeProbability + forensicPenalty;
    }
    reasons.unshift(...visionResult.reasons.map((r) => `Gemini Vision: ${r}`));
  }

  if (fakeScore === null) {
    // Fallback if neither local CLIP nor Gemini Vision is active
    fakeScore = forensicHardFake ? 92 : Math.min(98, 15 + forensicPenalty);
    if (!forensicHardFake) {
      reasons.push('Neural vision model disabled/unavailable; evaluated via pixel forensics & capture metadata');
    }
  } else if (forensicHardFake) {
    fakeScore = Math.max(fakeScore, 92);
  }

  const fakeProbability = Math.max(2, Math.min(99, Math.round(fakeScore)));
  const authenticityScore = 100 - fakeProbability;

  let verdict = 'REAL';
  let approvalStatus = 'AI_APPROVED';
  if (fakeProbability >= 70) {
    verdict = 'LIKELY_FAKE';
    approvalStatus = 'AI_REJECTED';
  } else if (fakeProbability >= 45) {
    verdict = 'SUSPICIOUS';
    approvalStatus = 'FLAGGED_REVIEW';
  }

  return {
    aiAnalysis: {
      analysisBasis: 'LIVE_IMAGE_ONLY',
      fakeProbability,
      authenticityScore,
      verdict,
      approvalStatus,
      reasons,
      analyzedAt: new Date(),
    },
    imageHash,
    imageMeta: {
      mimeType,
      width,
      height,
      byteSize: buffer.length,
      capturedAt: imageMeta.capturedAt ? new Date(imageMeta.capturedAt) : new Date(),
      captureSource: imageMeta.captureSource || 'LIVE_CAMERA',
    },
  };
}

function sortByDistance(items, lat, lng) {
  return items
    .map((item) => ({
      item,
      distanceKm: haversineKm(lat, lng, item.location.lat, item.location.lng),
    }))
    .sort((a, b) => a.distanceKm - b.distanceKm);
}

async function coordinateEmergencyDispatch(payload, user) {
  const { title, emergencyType, severity, peopleAffected, location, description, liveImage, imageMeta } = payload;

  const { aiAnalysis, imageHash, imageMeta: verifiedImageMeta } = await analyzeImageAuthenticity({
    liveImage,
    imageMeta,
  });

  const caseNumber = `RESQ-${Date.now().toString().slice(-6)}-${Math.floor(100 + Math.random() * 900)}`;

  const timeline = [
    {
      event: 'Incident Reported with Live Photo',
      actor: user.name,
      detail: `Submitted "${title}" (${emergencyType} • ${severity}) with live camera evidence (${verifiedImageMeta.width}x${verifiedImageMeta.height})`,
      timestamp: new Date(),
    },
    {
      event: 'Visual AI Authenticity Analysis',
      actor: 'ResQ Neural Vision AI',
      detail: `Image-Only Fake Risk: ${aiAnalysis.fakeProbability}% | Verdict: ${aiAnalysis.verdict} (${aiAnalysis.approvalStatus})`,
      timestamp: new Date(),
    },
  ];

  // If AI rejects based on the live photo (>= 70% fake flag), withhold automatic dispatch
  if (aiAnalysis.approvalStatus === 'AI_REJECTED') {
    timeline.push({
      event: 'Auto-Dispatch Withheld',
      actor: 'ResQ Neural Vision AI',
      detail:
        'Live photo failed visual emergency verification (>=70% non-emergency/fake flag). Sent to Admin Registry for manual inspection.',
      timestamp: new Date(),
    });

    const rejectedIncident = await Incident.create({
      caseNumber,
      reportedBy: user._id,
      reporterName: user.name,
      reporterPhone: user.phone || '',
      title,
      emergencyType,
      severity,
      peopleAffected,
      location,
      description,
      liveImage,
      imageHash,
      imageMeta: verifiedImageMeta,
      aiAnalysis,
      status: 'AI Rejected',
      timeline,
    });

    return rejectedIncident;
  }

  const [hospitals, ambulances, policeStations, fireTrucks, rescueTeams] = await Promise.all([
    Hospital.find({ status: 'Active', availableBeds: { $gt: 0 } }),
    Ambulance.find({ status: 'Available' }),
    PoliceStation.find({}),
    FireTruck.find({ status: 'Available' }),
    RescueTeam.find({ status: 'Available' }),
  ]);

  const sortedHospitals = sortByDistance(hospitals, location.lat, location.lng);
  const preferredHospitalMatch =
    severity === 'Critical' || severity === 'High'
      ? sortedHospitals.find((h) => h.item.availableIcuBeds > 0) || sortedHospitals[0]
      : sortedHospitals[0];

  const sortedAmbulances = sortByDistance(ambulances, location.lat, location.lng);
  const nearestAmbulanceMatch = sortedAmbulances[0] || null;

  const sortedPolice = sortByDistance(policeStations, location.lat, location.lng);
  const nearestPoliceMatch = sortedPolice[0] || null;

  const assignedResources = {
    hospital: null,
    hospitalName: '',
    hospitalDistanceKm: null,
    bedsReserved: 0,
    ambulance: null,
    ambulanceCode: '',
    ambulanceDistanceKm: null,
    ambulanceEtaMinutes: null,
    fireTruck: null,
    fireTruckCode: '',
    rescueTeam: null,
    rescueTeamName: '',
    policeStation: null,
    policeStationName: '',
    policeStationPhone: '',
    policeDistanceKm: null,
    policeCaseDispatched: false,
    policeDispatchedAt: null,
  };

  const incident = new Incident({
    caseNumber,
    reportedBy: user._id,
    reporterName: user.name,
    reporterPhone: user.phone || '',
    title,
    emergencyType,
    severity,
    peopleAffected,
    location,
    description,
    liveImage,
    imageHash,
    imageMeta: verifiedImageMeta,
    aiAnalysis,
    assignedResources,
    status: 'AI Dispatched',
    timeline,
  });

  if (preferredHospitalMatch) {
    const hosp = preferredHospitalMatch.item;
    const reserveCount = Math.max(1, Math.min(peopleAffected, 3, hosp.availableBeds));
    hosp.availableBeds = Math.max(0, hosp.availableBeds - reserveCount);
    if ((severity === 'Critical' || severity === 'High') && hosp.availableIcuBeds > 0) {
      hosp.availableIcuBeds = Math.max(0, hosp.availableIcuBeds - 1);
    }
    if (hosp.availableBeds === 0) hosp.status = 'Full';
    await hosp.save();

    incident.assignedResources.hospital = hosp._id;
    incident.assignedResources.hospitalName = hosp.name;
    incident.assignedResources.hospitalDistanceKm = preferredHospitalMatch.distanceKm;
    incident.assignedResources.bedsReserved = reserveCount;

    incident.timeline.push({
      event: 'Hospital Bed Matched',
      actor: 'ResQ AI Engine',
      detail: `Filtered ${hosp.name} (${preferredHospitalMatch.distanceKm} km away). Reserved ${reserveCount} bed(s); ${hosp.availableBeds} remaining.`,
      timestamp: new Date(),
    });
  } else {
    incident.timeline.push({
      event: 'Hospital Capacity Alert',
      actor: 'ResQ AI Engine',
      detail: 'No hospital with free beds currently available; escalated to Admin Command.',
      timestamp: new Date(),
    });
  }

  if (nearestAmbulanceMatch) {
    const amb = nearestAmbulanceMatch.item;
    const eta = Math.max(3, Math.round((nearestAmbulanceMatch.distanceKm / 40) * 60 + 2));
    amb.status = 'Dispatched';
    amb.assignedIncidentId = incident._id;
    await amb.save();

    incident.assignedResources.ambulance = amb._id;
    incident.assignedResources.ambulanceCode = amb.unitCode;
    incident.assignedResources.ambulanceDistanceKm = nearestAmbulanceMatch.distanceKm;
    incident.assignedResources.ambulanceEtaMinutes = eta;

    incident.timeline.push({
      event: 'Ambulance Dispatched',
      actor: 'ResQ AI Engine',
      detail: `Assigned ${amb.unitCode} (${amb.type}, Driver: ${amb.driverName}) — ${nearestAmbulanceMatch.distanceKm} km away, ETA ~${eta} mins.`,
      timestamp: new Date(),
    });
  } else {
    incident.timeline.push({
      event: 'No Ambulance Available',
      actor: 'ResQ AI Engine',
      detail: 'All ambulance units currently busy; queued for Admin allocation.',
      timestamp: new Date(),
    });
  }

  if (nearestPoliceMatch) {
    const ps = nearestPoliceMatch.item;
    ps.activeAlertsCount = (ps.activeAlertsCount || 0) + 1;
    await ps.save();

    incident.assignedResources.policeStation = ps._id;
    incident.assignedResources.policeStationName = ps.name;
    incident.assignedResources.policeStationPhone = ps.phone;
    incident.assignedResources.policeDistanceKm = nearestPoliceMatch.distanceKm;
    incident.assignedResources.policeCaseDispatched = true;
    incident.assignedResources.policeDispatchedAt = new Date();

    incident.timeline.push({
      event: 'Police Station Notified',
      actor: 'ResQ AI Engine',
      detail: `Case dossier & live photo evidence transmitted to ${ps.name} (${nearestPoliceMatch.distanceKm} km away, ${ps.phone}).`,
      timestamp: new Date(),
    });
  }

  if (['Fire', 'Gas Leak', 'Accident'].includes(emergencyType) && fireTrucks.length > 0) {
    const nearestFire = sortByDistance(fireTrucks, location.lat, location.lng)[0];
    if (nearestFire) {
      const ft = nearestFire.item;
      ft.status = 'Dispatched';
      ft.assignedIncidentId = incident._id;
      await ft.save();
      incident.assignedResources.fireTruck = ft._id;
      incident.assignedResources.fireTruckCode = ft.unitCode;
      incident.timeline.push({
        event: 'Fire Unit Dispatched',
        actor: 'ResQ AI Engine',
        detail: `Dispatched ${ft.unitCode} from ${ft.stationName} (${nearestFire.distanceKm} km away).`,
        timestamp: new Date(),
      });
    }
  }

  if (
    (['Flood', 'Structural Collapse'].includes(emergencyType) ||
      (severity === 'Critical' && peopleAffected >= 4)) &&
    rescueTeams.length > 0
  ) {
    const nearestRescue = sortByDistance(rescueTeams, location.lat, location.lng)[0];
    if (nearestRescue) {
      const rt = nearestRescue.item;
      rt.status = 'Dispatched';
      rt.assignedIncidentId = incident._id;
      await rt.save();
      incident.assignedResources.rescueTeam = rt._id;
      incident.assignedResources.rescueTeamName = rt.teamName;
      incident.timeline.push({
        event: 'Rescue Team Dispatched',
        actor: 'ResQ AI Engine',
        detail: `Deployed ${rt.teamName} (${rt.specialty}, ${rt.membersCount} personnel).`,
        timestamp: new Date(),
      });
    }
  }

  await incident.save();
  return incident;
}

module.exports = {
  haversineKm,
  getVisionClassifier,
  analyzeImageAuthenticity,
  coordinateEmergencyDispatch,
};
