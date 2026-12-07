const express = require('express');
const Incident = require('../models/Incident');
const { protect, adminOnly } = require('../middleware/auth');

const router = express.Router();

// GET /api/analytics/incidents — Searchable graphical dashboard for Admin & police verification
router.get('/incidents', protect, adminOnly, async (req, res) => {
  try {
    const { location, days, fromDate, toDate, activeOnly, emergencyType, severity, aiApprovalStatus } = req.query;

    const filter = {};

    // Location search (matches area, address, or title)
    if (location && location.trim()) {
      const regex = new RegExp(location.trim(), 'i');
      filter.$or = [
        { 'location.area': regex },
        { 'location.address': regex },
        { title: regex },
        { 'assignedResources.policeStationName': regex },
      ];
    }

    // Date range filter
    const dateFilter = {};
    if (fromDate) {
      dateFilter.$gte = new Date(fromDate);
    } else if (days) {
      const numDays = Math.max(1, Number(days) || 7);
      dateFilter.$gte = new Date(Date.now() - numDays * 24 * 60 * 60 * 1000);
    }
    if (toDate) {
      const end = new Date(toDate);
      end.setHours(23, 59, 59, 999);
      dateFilter.$lte = end;
    }
    if (Object.keys(dateFilter).length > 0) {
      filter.createdAt = dateFilter;
    }

    if (activeOnly === 'true') {
      filter.status = { $in: ['Reported', 'AI Dispatched', 'En Route', 'On Scene'] };
    }
    if (emergencyType && emergencyType !== 'ALL') {
      filter.emergencyType = emergencyType;
    }
    if (severity && severity !== 'ALL') {
      filter.severity = severity;
    }
    if (aiApprovalStatus && aiApprovalStatus !== 'ALL') {
      filter['aiAnalysis.approvalStatus'] = aiApprovalStatus;
    }

    const incidents = await Incident.find(filter)
      .populate('assignedResources.policeStation', 'name jurisdiction phone')
      .populate('assignedResources.hospital', 'name')
      .populate('assignedResources.ambulance', 'unitCode')
      .sort({ createdAt: -1 });

    // Build daily timeline aggregation
    const dailyMap = new Map();
    const typeMap = new Map();
    const severityMap = new Map();
    const areaMap = new Map();

    let activeCount = 0;
    let aiApprovedCount = 0;
    let aiRejectedCount = 0;
    let haltedCount = 0;
    let fakeProbSum = 0;

    for (const inc of incidents) {
      const dateKey = new Date(inc.createdAt).toISOString().slice(0, 10);
      if (!dailyMap.has(dateKey)) {
        dailyMap.set(dateKey, {
          date: dateKey,
          total: 0,
          active: 0,
          resolved: 0,
          aiRejected: 0,
          halted: 0,
        });
      }
      const d = dailyMap.get(dateKey);
      d.total += 1;

      const isActive = ['Reported', 'AI Dispatched', 'En Route', 'On Scene'].includes(inc.status);
      if (isActive) {
        d.active += 1;
        activeCount += 1;
      } else if (inc.status === 'Resolved') {
        d.resolved += 1;
      } else if (inc.status === 'AI Rejected') {
        d.aiRejected += 1;
      } else if (inc.status === 'Halted by Admin') {
        d.halted += 1;
        haltedCount += 1;
      }

      if (inc.aiAnalysis?.approvalStatus === 'AI_APPROVED') aiApprovedCount += 1;
      if (inc.aiAnalysis?.approvalStatus === 'AI_REJECTED') aiRejectedCount += 1;
      fakeProbSum += inc.aiAnalysis?.fakeProbability || 0;

      typeMap.set(inc.emergencyType, (typeMap.get(inc.emergencyType) || 0) + 1);
      severityMap.set(inc.severity, (severityMap.get(inc.severity) || 0) + 1);
      const areaKey = inc.location?.area || 'Unspecified';
      areaMap.set(areaKey, (areaMap.get(areaKey) || 0) + 1);
    }

    const dailySeries = Array.from(dailyMap.values()).sort((a, b) => a.date.localeCompare(b.date));
    const byType = Array.from(typeMap.entries()).map(([name, count]) => ({ name, count }));
    const bySeverity = Array.from(severityMap.entries()).map(([name, count]) => ({ name, count }));
    const byArea = Array.from(areaMap.entries())
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count);

    res.json({
      summary: {
        totalMatched: incidents.length,
        activeCount,
        aiApprovedCount,
        aiRejectedCount,
        haltedCount,
        avgFakeProbability: incidents.length ? Math.round(fakeProbSum / incidents.length) : 0,
      },
      dailySeries,
      byType,
      bySeverity,
      byArea,
      incidents,
    });
  } catch (err) {
    console.error('[Analytics Error]', err);
    res.status(500).json({ message: 'Failed to load analytics', error: err.message });
  }
});

module.exports = router;
