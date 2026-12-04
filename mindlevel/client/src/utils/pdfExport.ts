import type { IntelligenceReport, UserProfile } from '../types';

export async function exportIntelligenceReportPdf(user: UserProfile, report: IntelligenceReport) {
  const { jsPDF } = await import('jspdf');
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  let y = 16;

  // Header Banner
  doc.setFillColor(15, 118, 110); // #0F766E
  doc.rect(0, 0, pageWidth, 32, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.text('MINDLEVEL — Intelligence Training Report', 14, 14);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.text(`${report.scopeLabel}${report.isDemo ? ' [DEMO SAMPLE DATA]' : ''}`, 14, 21);
  doc.text(`Player: ${user.displayName} (@${user.username})  |  Rank: ${report.overall.rank}  |  Generated: ${new Date().toLocaleDateString()}`, 14, 27);

  y = 42;
  doc.setTextColor(30, 41, 59); // #1E293B

  // Section A: Overall Performance
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.text('A. Overall Cognitive Performance', 14, y);
  y += 6;

  doc.setFillColor(241, 245, 249); // #F1F5F9
  doc.roundedRect(14, y, pageWidth - 28, 24, 2, 2, 'F');
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  const metricsLine1 = `Performance Score: ${report.overall.performanceScore}/100    |    Accuracy: ${report.overall.accuracyPct}%    |    Avg Response: ${report.overall.avgResponseTimeSec}s`;
  const metricsLine2 = `Challenges: ${report.overall.totalChallenges} (${report.overall.correctAnswers} Correct / ${report.overall.incorrectAnswers} Missed)    |    Total XP: ${report.overall.totalXp}    |    Level: ${report.overall.currentLevel}/30`;
  doc.text(metricsLine1, 18, y + 9);
  doc.text(metricsLine2, 18, y + 17);
  y += 32;

  // Section B: 9 Cognitive Skills
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.text('B. Cognitive Skill Breakdown', 14, y);
  y += 6;

  doc.setFontSize(9.5);
  for (const s of report.skills) {
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(30, 41, 59);
    doc.text(s.skill, 14, y + 4);
    doc.setFont('helvetica', 'normal');
    const scoreText = s.assessed ? `${s.score}/100 (${s.status})` : 'Not Yet Assessed';
    doc.text(scoreText, 64, y + 4);

    // Progress Bar
    doc.setFillColor(226, 232, 240);
    doc.rect(112, y + 1, 80, 3.5, 'F');
    if (s.assessed) {
      doc.setFillColor(s.score >= 75 ? 15 : 37, s.score >= 75 ? 118 : 99, s.score >= 75 ? 110 : 235);
      doc.rect(112, y + 1, Math.max(2, (s.score / 100) * 80), 3.5, 'F');
    }
    y += 7;
  }
  y += 4;

  // Helper for wrapped bullet sections
  const drawSection = (title: string, items: string[], accentRgb: [number, number, number]) => {
    if (y > 250) {
      doc.addPage();
      y = 18;
    }
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.setTextColor(accentRgb[0], accentRgb[1], accentRgb[2]);
    doc.text(title, 14, y);
    y += 5;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    doc.setTextColor(30, 41, 59);
    for (const item of items) {
      const lines = doc.splitTextToSize(`• ${item}`, pageWidth - 30);
      if (y + lines.length * 4.5 > 275) {
        doc.addPage();
        y = 18;
      }
      doc.text(lines, 16, y);
      y += lines.length * 4.5 + 1.5;
    }
    y += 3;
  };

  drawSection(
    'C. Key Strengths',
    report.strengths.length > 0
      ? report.strengths.map((s) => `${s.skill} (${s.score}/100): ${s.evidence}`)
      : ['Complete additional challenges to establish statistically supported strengths.'],
    [15, 118, 110]
  );

  drawSection(
    'D. Areas for Improvement',
    report.areasForImprovement.length > 0
      ? report.areasForImprovement.map((a) => `${a.skill} (${a.score}/100): ${a.recommendation}`)
      : ['All currently assessed skills are performing solidly. Advance to higher difficulty tiers!'],
    [37, 99, 235]
  );

  drawSection('E. Performance Insights', report.insights, [30, 41, 59]);
  drawSection('F. Personalized Improvement Plan', report.improvementPlan, [15, 118, 110]);

  // Footer Disclaimer
  if (y > 265) {
    doc.addPage();
    y = 20;
  }
  doc.setDrawColor(203, 213, 225);
  doc.line(14, 275, pageWidth - 14, 275);
  doc.setFontSize(8);
  doc.setTextColor(100, 116, 139);
  const discLines = doc.splitTextToSize(report.disclaimer, pageWidth - 28);
  doc.text(discLines, 14, 280);

  doc.save(`MINDLEVEL_Intelligence_Report_${user.username}.pdf`);
}
