export const DAYS_OF_WEEK = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export const DEFAULT_GRADE_SCALE = [
  { grade: 'O', minPercent: 90, points: 10 },
  { grade: 'A+', minPercent: 80, points: 9 },
  { grade: 'A', minPercent: 70, points: 8 },
  { grade: 'B+', minPercent: 60, points: 7 },
  { grade: 'B', minPercent: 50, points: 6 },
  { grade: 'C', minPercent: 40, points: 5 },
  { grade: 'F', minPercent: 0, points: 0 },
];

export function getGradeFromPercentage(percentage, gradeScale = DEFAULT_GRADE_SCALE) {
  const sorted = [...gradeScale].sort((a, b) => Number(b.minPercent) - Number(a.minPercent));
  const match = sorted.find((tier) => percentage >= Number(tier.minPercent));
  return match || { grade: 'F', minPercent: 0, points: 0 };
}

export function calculateAttendanceStats(attendanceList = []) {
  const totals = attendanceList.reduce(
    (acc, item) => {
      const present = Math.max(0, Number(item.present) || 0);
      const total = Math.max(present, Number(item.total) || 0);
      acc.totalPresent += present;
      acc.totalClasses += total;
      return acc;
    },
    { totalPresent: 0, totalClasses: 0 }
  );

  const totalAbsent = Math.max(0, totals.totalClasses - totals.totalPresent);
  const overallPercentage =
    totals.totalClasses > 0 ? (totals.totalPresent / totals.totalClasses) * 100 : 0;

  return {
    totalSubjects: attendanceList.length,
    totalPresent: totals.totalPresent,
    totalAbsent,
    totalClasses: totals.totalClasses,
    overallPercentage,
  };
}

export function calculateAcademicPerformance(
  subjectsList = [],
  marksList = [],
  gradeScale = DEFAULT_GRADE_SCALE
) {
  const subjectMap = new Map();

  subjectsList.forEach((sub) => {
    const name = String(sub.name || '').trim();
    if (!name) return;
    subjectMap.set(name.toLowerCase(), {
      id: sub.id,
      name,
      credits: Math.max(0.5, Number(sub.credits) || 3),
      isSample: Boolean(sub.isSample),
      assessments: [],
    });
  });

  marksList.forEach((record) => {
    const name = String(record.subject || '').trim();
    if (!name) return;
    const key = name.toLowerCase();
    if (!subjectMap.has(key)) {
      subjectMap.set(key, {
        id: `auto-${key}`,
        name,
        credits: Math.max(0.5, Number(record.credits) || 3),
        isSample: Boolean(record.isSample),
        assessments: [],
      });
    }
    const entry = subjectMap.get(key);
    if (record.credits && !subjectsList.some((s) => s.name?.toLowerCase() === key)) {
      entry.credits = Math.max(0.5, Number(record.credits) || entry.credits);
    }
    entry.assessments.push(record);
  });

  let totalObtained = 0;
  let totalMaximum = 0;
  let weightedPoints = 0;
  let totalGradedCredits = 0;

  const subjectSummaries = Array.from(subjectMap.values()).map((sub) => {
    const obtained = sub.assessments.reduce((sum, a) => sum + (Number(a.obtained) || 0), 0);
    const maximum = sub.assessments.reduce((sum, a) => sum + (Number(a.maximum) || 0), 0);
    const hasAssessments = sub.assessments.length > 0 && maximum > 0;
    const percentage = hasAssessments ? (obtained / maximum) * 100 : null;
    const gradeInfo = percentage !== null ? getGradeFromPercentage(percentage, gradeScale) : null;

    if (hasAssessments && gradeInfo) {
      totalObtained += obtained;
      totalMaximum += maximum;
      weightedPoints += gradeInfo.points * sub.credits;
      totalGradedCredits += sub.credits;
    }

    return {
      ...sub,
      obtained,
      maximum,
      hasAssessments,
      percentage,
      grade: gradeInfo?.grade || null,
      gradePoints: gradeInfo?.points ?? null,
    };
  });

  const hasSufficientData = marksList.length > 0 && totalMaximum > 0 && totalGradedCredits > 0;
  const overallPercentage = totalMaximum > 0 ? (totalObtained / totalMaximum) * 100 : null;
  const gpa = hasSufficientData ? weightedPoints / totalGradedCredits : null;

  return {
    totalSubjects: subjectSummaries.length,
    totalAssessments: marksList.length,
    totalObtained,
    totalMaximum,
    overallPercentage,
    gpa,
    hasSufficientData,
    totalGradedCredits,
    subjectSummaries,
  };
}

export function getUpcomingClasses(timetableList = [], limit = 4, now = new Date()) {
  if (!Array.isArray(timetableList) || timetableList.length === 0) return [];

  const jsDay = now.getDay(); // 0=Sun, 1=Mon...6=Sat
  const dayNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const currentTime = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;

  const orderedDays = [];
  for (let offset = 0; offset < 7; offset += 1) {
    const idx = (jsDay + offset) % 7;
    if (dayNames[idx] !== 'Sunday') {
      orderedDays.push({ day: dayNames[idx], offset });
    }
  }

  const upcoming = [];
  orderedDays.forEach(({ day, offset }) => {
    const daySlots = timetableList
      .filter((slot) => slot.day === day)
      .sort((a, b) => String(a.startTime || '').localeCompare(String(b.startTime || '')));

    daySlots.forEach((slot) => {
      if (offset === 0 && String(slot.endTime || slot.startTime || '') <= currentTime) {
        return;
      }
      upcoming.push({
        ...slot,
        whenLabel: offset === 0 ? 'Today' : offset === 1 ? 'Tomorrow' : day,
      });
    });
  });

  return upcoming.slice(0, limit);
}
