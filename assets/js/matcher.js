(function (global) {
  'use strict';

  function normalize(str) {
    return String(str || '').trim().toLowerCase();
  }

  function buildSkillSet(skills) {
    return new Set((skills || []).map(normalize).filter(Boolean));
  }

  function isAdjacentSkill(targetSkill, studentSkillSet) {
    const adjacency = global.InternMatchData.SKILL_ADJACENCY;
    const key = normalize(targetSkill);
    const neighbors = adjacency[key] || [];
    for (let i = 0; i < neighbors.length; i += 1) {
      if (studentSkillSet.has(normalize(neighbors[i]))) {
        return neighbors[i];
      }
    }
    // Check reverse mapping in case graph is asymmetric
    const keys = Object.keys(adjacency);
    for (let j = 0; j < keys.length; j += 1) {
      const k = keys[j];
      if (studentSkillSet.has(k) && adjacency[k].includes(key)) {
        return k;
      }
    }
    return null;
  }

  function scoreSkills(studentSkillSet, internship) {
    const req = internship.requiredSkills || [];
    const bonus = internship.bonusSkills || [];

    const matchedRequired = [];
    const adjacentRequired = [];
    const missingRequired = [];
    let reqEarned = 0;

    req.forEach((skill) => {
      const norm = normalize(skill);
      if (studentSkillSet.has(norm)) {
        matchedRequired.push(skill);
        reqEarned += 1;
      } else {
        const via = isAdjacentSkill(skill, studentSkillSet);
        if (via) {
          adjacentRequired.push({ skill, via });
          reqEarned += 0.55;
        } else {
          missingRequired.push(skill);
        }
      }
    });

    const matchedBonus = [];
    const missingBonus = [];
    let bonusEarned = 0;

    bonus.forEach((skill) => {
      const norm = normalize(skill);
      if (studentSkillSet.has(norm)) {
        matchedBonus.push(skill);
        bonusEarned += 1;
      } else if (isAdjacentSkill(skill, studentSkillSet)) {
        bonusEarned += 0.45;
      } else {
        missingBonus.push(skill);
      }
    });

    const reqRatio = req.length > 0 ? reqEarned / req.length : 1;
    const bonusRatio = bonus.length > 0 ? bonusEarned / bonus.length : 1;

    // 78% weight on required skills, 22% on bonus skills
    const skillScore = Math.round((reqRatio * 0.78 + bonusRatio * 0.22) * 100);

    return {
      score: Math.min(100, Math.max(0, skillScore)),
      matchedRequired,
      adjacentRequired,
      missingRequired,
      matchedBonus,
      missingBonus
    };
  }

  function scoreTrack(profile, internship) {
    const prefs = profile.preferredTracks || [];
    if (prefs.length === 0) return 65;
    if (prefs.includes(internship.track)) return 100;

    const adj = global.InternMatchData.TRACK_ADJACENCY[internship.track] || [];
    const hasAdjacent = prefs.some((t) => adj.includes(t));
    return hasAdjacent ? 55 : 22;
  }

  function scoreModeAndLocation(profile, internship) {
    const prefMode = profile.preferredMode || 'Flexible';
    const prefCity = normalize(profile.city);
    const jobCity = normalize(internship.location);

    if (prefMode === 'Flexible') {
      return internship.mode === 'Remote' || (prefCity && jobCity.includes(prefCity)) ? 100 : 82;
    }
    if (internship.mode === 'Remote') {
      return prefMode === 'Remote' ? 100 : 88;
    }
    if (internship.mode === prefMode) {
      if (prefCity && jobCity.includes(prefCity)) return 100;
      return 78;
    }
    if (internship.mode === 'Hybrid') {
      return prefCity && jobCity.includes(prefCity) ? 80 : 60;
    }
    return prefCity && jobCity.includes(prefCity) ? 62 : 35;
  }

  function scoreEligibilityAndStipend(profile, internship) {
    const notes = [];
    let score = 0;

    const gradYear = Number(profile.gradYear) || 2027;
    const yearMatch = (internship.eligibleYears || []).includes(gradYear);
    if (yearMatch) {
      score += 40;
      notes.push(`Class of ${gradYear} eligible`);
    } else {
      score += 10;
      notes.push(`Targets ${(internship.eligibleYears || []).join('/')} batch`);
    }

    const cgpa = Number(profile.cgpa) || 0;
    const minCgpa = Number(internship.minCgpa) || 0;
    if (cgpa >= minCgpa) {
      score += 35;
      notes.push(`CGPA ${cgpa.toFixed(1)} meets ${minCgpa.toFixed(1)}+ cutoff`);
    } else if (cgpa >= minCgpa - 0.5) {
      score += 18;
      notes.push(`CGPA slightly below ${minCgpa.toFixed(1)} cutoff`);
    } else {
      score += 5;
      notes.push(`Requires ${minCgpa.toFixed(1)}+ CGPA`);
    }

    const minStipend = Number(profile.minStipend) || 0;
    if (internship.stipend >= minStipend) {
      score += 25;
      notes.push(`Stipend ₹${internship.stipend.toLocaleString('en-IN')}/mo fits target`);
    } else if (internship.stipend >= minStipend * 0.75) {
      score += 15;
      notes.push(`Stipend ₹${internship.stipend.toLocaleString('en-IN')}/mo near target`);
    } else {
      score += 6;
      notes.push(`Stipend below ₹${minStipend.toLocaleString('en-IN')} target`);
    }

    return {
      score: Math.min(100, score),
      yearMatch,
      cgpaMatch: cgpa >= minCgpa,
      notes
    };
  }

  function computeMatch(profile, internship) {
    const studentSkillSet = buildSkillSet(profile.skills);
    const skillResult = scoreSkills(studentSkillSet, internship);
    const trackScore = scoreTrack(profile, internship);
    const modeScore = scoreModeAndLocation(profile, internship);
    const eligResult = scoreEligibilityAndStipend(profile, internship);

    // Weighted composite: Skills 55%, Track 18%, Mode/Location 12%, Eligibility/Stipend 15%
    const totalScore = Math.round(
      skillResult.score * 0.55 +
      trackScore * 0.18 +
      modeScore * 0.12 +
      eligResult.score * 0.15
    );

    let tier = 'Stretch Role';
    let tierClass = 'match-low';
    if (totalScore >= 80) {
      tier = 'Excellent Match';
      tierClass = 'match-high';
    } else if (totalScore >= 65) {
      tier = 'Strong Fit';
      tierClass = 'match-mid';
    } else if (totalScore >= 48) {
      tier = 'Growth Fit';
      tierClass = 'match-low';
    }

    let recommendation = 'Ready to apply — highlight matched skills in your pitch.';
    if (skillResult.missingRequired.length > 0) {
      const topGap = skillResult.missingRequired[0];
      const simProfile = { ...profile, skills: [...(profile.skills || []), topGap] };
      const simScore = computeRawScore(simProfile, internship);
      const delta = Math.max(1, simScore - totalScore);
      recommendation = `Adding ${topGap} boosts this match by +${delta}%.`;
    } else if (skillResult.adjacentRequired.length > 0) {
      recommendation = `Your ${skillResult.adjacentRequired[0].via} background transfers well to ${skillResult.adjacentRequired[0].skill}.`;
    }

    return {
      totalScore,
      tier,
      tierClass,
      breakdown: {
        skills: skillResult.score,
        track: trackScore,
        mode: modeScore,
        eligibility: eligResult.score
      },
      matchedRequired: skillResult.matchedRequired,
      adjacentRequired: skillResult.adjacentRequired,
      missingRequired: skillResult.missingRequired,
      matchedBonus: skillResult.matchedBonus,
      missingBonus: skillResult.missingBonus,
      eligibilityNotes: eligResult.notes,
      yearMatch: eligResult.yearMatch,
      cgpaMatch: eligResult.cgpaMatch,
      recommendation
    };
  }

  function computeRawScore(profile, internship) {
    const studentSkillSet = buildSkillSet(profile.skills);
    const skillResult = scoreSkills(studentSkillSet, internship);
    const trackScore = scoreTrack(profile, internship);
    const modeScore = scoreModeAndLocation(profile, internship);
    const eligResult = scoreEligibilityAndStipend(profile, internship);

    return Math.round(
      skillResult.score * 0.55 +
      trackScore * 0.18 +
      modeScore * 0.12 +
      eligResult.score * 0.15
    );
  }

  function analyzeSkillGaps(profile, internships) {
    const currentSet = buildSkillSet(profile.skills);
    const baselineScores = internships.map((item) => computeRawScore(profile, item));
    const baselineAvg = baselineScores.reduce((a, b) => a + b, 0) / Math.max(1, baselineScores.length);

    const candidateFrequency = {};
    internships.forEach((item) => {
      (item.requiredSkills || []).forEach((s) => {
        if (!currentSet.has(normalize(s))) {
          candidateFrequency[s] = (candidateFrequency[s] || 0) + 2;
        }
      });
      (item.bonusSkills || []).forEach((s) => {
        if (!currentSet.has(normalize(s))) {
          candidateFrequency[s] = (candidateFrequency[s] || 0) + 1;
        }
      });
    });

    const results = Object.keys(candidateFrequency).map((skill) => {
      const simProfile = { ...profile, skills: [...(profile.skills || []), skill] };
      let sum = 0;
      let newlyStrongCount = 0;
      let rolesImpacted = 0;

      internships.forEach((item, idx) => {
        const nextScore = computeRawScore(simProfile, item);
        sum += nextScore;
        if (nextScore > baselineScores[idx]) rolesImpacted += 1;
        if (baselineScores[idx] < 75 && nextScore >= 75) newlyStrongCount += 1;
      });

      const nextAvg = sum / Math.max(1, internships.length);
      const avgBoost = Number((nextAvg - baselineAvg).toFixed(1));

      return {
        skill,
        avgBoost,
        rolesImpacted,
        newlyStrongCount,
        demandScore: candidateFrequency[skill]
      };
    });

    return results
      .filter((r) => r.avgBoost > 0)
      .sort((a, b) => b.avgBoost - a.avgBoost || b.rolesImpacted - a.rolesImpacted)
      .slice(0, 8);
  }

  function generateTailoredPitch(profile, internship, matchResult) {
    const name = profile.name || 'a dedicated campus candidate';
    const college = profile.college || 'my university';
    const degree = profile.degree || 'Engineering';
    const gradYear = profile.gradYear || '2027';
    const cgpa = profile.cgpa ? ` (CGPA ${Number(profile.cgpa).toFixed(1)})` : '';
    const matched = matchResult.matchedRequired.length > 0
      ? matchResult.matchedRequired.slice(0, 4).join(', ')
      : (profile.skills || []).slice(0, 3).join(', ');
    const highlight = profile.highlight
      ? profile.highlight.trim()
      : 'built full-stack academic and hackathon projects focused on clean engineering.';

    const gapLine = matchResult.adjacentRequired.length > 0
      ? ` With my foundation in ${matchResult.adjacentRequired[0].via}, I can ramp up rapidly on ${matchResult.adjacentRequired[0].skill}.`
      : '';

    return (
      `Hi ${internship.company} Hiring Team,\n\n` +
      `I am ${name}, a ${degree} student (Class of ${gradYear}${cgpa}) at ${college}, applying for the ${internship.title} role. ` +
      `My hands-on skills in ${matched || 'software development'} align directly with your ${internship.track} deliverables.${gapLine}\n\n` +
      `Recently, I ${highlight.charAt(0).toLowerCase() + highlight.slice(1)} I am available for ${profile.availability || internship.duration} and would love to contribute to ${internship.company}.`
    );
  }

  function computeEventFit(profile, eventItem, learningPlan) {
    const studentSet = buildSkillSet(profile.skills);
    const planSet = new Set((learningPlan || []).map((p) => normalize(p.skill)));
    const skills = eventItem.skills || [];

    const matchedSkills = [];
    const learningMatchSkills = [];
    const newSkills = [];
    let earned = 0;

    skills.forEach((s) => {
      const norm = normalize(s);
      if (studentSet.has(norm)) {
        matchedSkills.push(s);
        earned += 1;
      } else if (isAdjacentSkill(s, studentSet)) {
        earned += 0.55;
        newSkills.push(s);
      } else {
        newSkills.push(s);
      }
      if (!studentSet.has(norm) && planSet.has(norm)) {
        learningMatchSkills.push(s);
      }
    });

    const skillScore = skills.length ? (earned / skills.length) * 100 : 80;
    const trackScore = scoreTrack(profile, { track: eventItem.track });
    const modeFit = eventItem.mode === 'Online' || eventItem.mode === 'Hybrid' ? 100 : 75;
    const totalScore = Math.round(skillScore * 0.62 + trackScore * 0.23 + modeFit * 0.15);

    let tierClass = 'match-low';
    if (totalScore >= 78) tierClass = 'match-high';
    else if (totalScore >= 58) tierClass = 'match-mid';

    let tip = 'Great opportunity to add a verified campus project to your portfolio.';
    if (learningMatchSkills.length > 0) {
      tip = `Covers ${learningMatchSkills[0]} from your Learning Plan — ideal for closing your skill gap.`;
    } else if (eventItem.ppiOpportunity) {
      tip = 'Includes direct Pre-Placement Interview (PPI) / internship fast-track opportunities.';
    }

    return {
      totalScore: Math.min(100, Math.max(0, totalScore)),
      tierClass,
      matchedSkills,
      newSkills,
      learningMatchSkills,
      tip
    };
  }

  global.InternMatchEngine = {
    computeMatch,
    computeEventFit,
    analyzeSkillGaps,
    generateTailoredPitch
  };
})(window);
